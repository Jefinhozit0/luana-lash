import "server-only";
import { confirmPayment } from "./booking";
import { getPayment, mercadoPagoEnabled } from "./payments";
import { db } from "./supabase/admin";

export const DEPOSIT_EXPIRED_REASON = "Pagamento do sinal não realizado no prazo";

export async function reconcilePix(appointmentId: string, payment?: Awaited<ReturnType<typeof getPayment>>) {
  const supabase = db();
  const { data: booking, error } = await supabase.from("appointments")
    .select("id, status, payment_id, deposit_cents, deposit_paid, payment_expires_at, cancel_reason")
    .eq("id", appointmentId).maybeSingle();
  if (error) throw error;
  if (!booking || booking.deposit_paid) return null;
  if (!booking.payment_id) {
    return booking.status === "pending_payment" && !booking.payment_expires_at ? "awaiting" : null;
  }
  if (!mercadoPagoEnabled()) return null;
  if (booking.status !== "pending_payment" &&
      !(booking.status === "cancelled" && booking.cancel_reason === DEPOSIT_EXPIRED_REASON)) return null;

  const charge = payment ?? await getPayment(booking.payment_id);
  if (charge.id !== booking.payment_id || charge.externalReference !== booking.id ||
      charge.amountCents !== booking.deposit_cents || charge.currency !== "BRL" || charge.method !== "pix") return null;

  if (charge.status === "approved") {
    await confirmPayment(booking.id, charge, booking.status === "cancelled" ? DEPOSIT_EXPIRED_REASON : undefined);
    return "paid";
  }

  const expires = Date.parse(booking.payment_expires_at ?? "");
  if (["cancelled", "rejected", "expired"].includes(charge.status) && booking.payment_expires_at && expires <= Date.now()) {
    if (booking.status === "pending_payment") {
      const { error } = await supabase.from("appointments").update({
        status: "cancelled", cancelled_at: new Date().toISOString(), cancel_reason: DEPOSIT_EXPIRED_REASON,
      }).eq("id", booking.id).eq("status", "pending_payment").eq("deposit_paid", false)
        .eq("payment_id", charge.id).eq("payment_expires_at", booking.payment_expires_at);
      if (error) throw error;
    }
    return "expired";
  }
  return charge.status === "pending" && expires > Date.now() ? "awaiting" : null;
}

export async function reconcileOutstandingPix() {
  if (!mercadoPagoEnabled()) return;
  const supabase = db();
  const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { data, error } = await supabase.from("appointments").select("id")
    .eq("deposit_paid", false).not("payment_id", "is", null)
    .or(`status.eq.pending_payment,and(status.eq.cancelled,cancel_reason.eq.${DEPOSIT_EXPIRED_REASON},cancelled_at.gte.${cutoff})`)
    .order("payment_expires_at").limit(100);
  if (error) throw error;
  for (let index = 0; index < data.length; index += 10) {
    const results = await Promise.allSettled(data.slice(index, index + 10).map(({ id }) => reconcilePix(id)));
    if (results.some((result) => result.status === "rejected")) console.error("[pix] Conciliação parcial. Haverá nova tentativa.");
  }
}
