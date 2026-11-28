import "server-only";
import { db } from "./supabase/admin";
import { getSettings } from "./data";
import { confirmationMessage, reminderMessage } from "./notify";
import type { AppointmentWithCustomer } from "./types";

export async function getAppointmentsBetween(fromIso: string, toIso: string, includeCancelled = true) {
  let q = db()
    .from("appointments")
    .select("*, customers(*)")
    .gte("starts_at", fromIso)
    .lt("starts_at", toIso)
    .order("starts_at");
  if (!includeCancelled) q = q.not("status", "in", "(cancelled)");
  const { data, error } = await q;
  if (error) throw error;
  return data as AppointmentWithCustomer[];
}

/** Anexa as mensagens prontas de WhatsApp usadas nos botões manuais. */
export async function withMessages(list: AppointmentWithCustomer[]) {
  const { address } = await getSettings();
  const expired = list.filter((a) => a.status === "cancelled" &&
    a.cancel_reason === "Pagamento do sinal não realizado no prazo" && a.payment_expires_at);
  const rebooked = new Set<string>();
  if (expired.length) {
    const customerIds = [...new Set(expired.map((a) => a.customer_id))];
    const earliestExpiry = expired.map((a) => a.payment_expires_at!).sort()[0];
    const { data, error } = await db().from("appointments")
      .select("customer_id, created_at").in("customer_id", customerIds)
      .in("status", ["confirmed", "completed"]).gt("created_at", earliestExpiry);
    if (error) throw error;
    for (const booking of expired) {
      if (data.some((a) => a.customer_id === booking.customer_id && Date.parse(a.created_at) > Date.parse(booking.payment_expires_at!))) {
        rebooked.add(booking.id);
      }
    }
  }
  return list.map((a) => ({
    a,
    messages: {
      confirmation: confirmationMessage(a, a.customers, address),
      reminder: reminderMessage(a, a.customers, address),
      depositExpired: expired.includes(a),
      rebooked: rebooked.has(a.id),
    },
  }));
}
