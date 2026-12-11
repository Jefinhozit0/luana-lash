import "server-only";
import { db } from "./supabase/admin";
import { getServices, getSettings } from "./data";
import { isSlotAvailable } from "./availability";
import { depositFor, localToDate, normalizePhone } from "./format";
import { createPixCharge, mercadoPagoEnabled, type getPayment } from "./payments";
import { notifyAppointmentPush, notifyCancelled, notifyConfirmed, notifyDepositPending, notifyRescheduled } from "./notify";
import type { Appointment, Customer, Service } from "./types";

export class BookingError extends Error {}

/** Encontra a cliente pelo telefone (ou cria) e atualiza nome/e-mail/vínculo com login. */
export async function upsertCustomer(input: { name: string; phone: string; email?: string | null; userId?: string | null }) {
  const supabase = db();
  const phone = normalizePhone(input.phone);
  const { data: existing } = await supabase.from("customers").select("*").eq("phone", phone).maybeSingle();
  if (existing) {
    const patch: Partial<Customer> = { name: input.name || existing.name };
    if (input.email) patch.email = input.email.toLowerCase();
    if (input.userId && !existing.user_id) patch.user_id = input.userId;
    const { data, error } = await supabase.from("customers").update(patch).eq("id", existing.id).select().single();
    if (error) throw error;
    return data as Customer;
  }
  const { data, error } = await supabase
    .from("customers")
    .insert({ name: input.name, phone, email: input.email?.toLowerCase() || null, user_id: input.userId ?? null })
    .select()
    .single();
  if (error) throw error;
  return data as Customer;
}

export async function getService(id: string): Promise<Service | null> {
  return (await getServices(false)).find((s) => s.id === id) ?? null;
}

/** Agendamento online feito pela cliente. */
export async function createOnlineBooking(input: {
  serviceId: string;
  date: string;
  time: string;
  name: string;
  phone: string;
  email: string;
  notes?: string;
  userId?: string | null;
}) {
  const supabase = db();
  const service = await getService(input.serviceId);
  if (!service || !service.active) throw new BookingError("Serviço indisponível.");
  if (!(await isSlotAvailable(input.date, input.time, service.duration_min))) {
    throw new BookingError("Esse horário acabou de ser reservado. Escolha outro, por favor.");
  }

  const settings = await getSettings();
  const customer = await upsertCustomer(input);
  const startsAt = localToDate(input.date, input.time);
  const endsAt = new Date(startsAt.getTime() + service.duration_min * 60_000);
  const deposit = depositFor(service.price_cents, settings.deposit_type, settings.deposit_value);
  const useMp = deposit > 0 && mercadoPagoEnabled();
  // A API exige 30 minutos a partir da emissão. Reserve um minuto para a criação da cobrança.
  const pixTimeoutMin = Math.min(Math.max(settings.payment_timeout_min, 31), 30 * 24 * 60);

  const { data: appt, error } = await supabase
    .from("appointments")
    .insert({
      customer_id: customer.id,
      service_id: service.id,
      service_name: service.name,
      price_cents: service.price_cents,
      duration_min: service.duration_min,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      status: deposit > 0 ? "pending_payment" : "confirmed",
      deposit_cents: deposit,
      // Com Mercado Pago o Pix expira sozinho; no Pix manual a Luana confirma ou cancela.
      payment_expires_at: useMp ? new Date(Date.now() + pixTimeoutMin * 60_000).toISOString() : null,
      notes: input.notes || null,
      source: "online",
    })
    .select()
    .single();
  if (error) {
    if (error.code === "23P01") throw new BookingError("Esse horário acabou de ser reservado. Escolha outro, por favor.");
    throw error;
  }
  let appointment = appt as Appointment;

  if (useMp) {
    const pix = await createPixCharge({
      amountCents: deposit,
      description: `Sinal - ${service.name}`,
      email: input.email,
      name: input.name,
      externalReference: appointment.id,
      expiresAt: new Date(appointment.payment_expires_at!),
    }).catch(async (error: unknown) => {
      // Sem cobrança não dá para segurar o horário: libera e avisa.
      await supabase.from("appointments").delete().eq("id", appointment.id);
      console.error(error);
      throw new BookingError("Não foi possível gerar o Pix agora. Tente novamente em instantes.");
    });
    const { data, error } = await supabase
      .from("appointments")
      .update({ payment_id: pix.id, pix_qr_code: pix.qrCode, pix_qr_base64: pix.qrBase64 })
      .eq("id", appointment.id)
      .select()
      .single();
    if (error) throw error;
    appointment = data as Appointment;
  }

  if (appointment.status === "pending_payment") {
    await notifyDepositPending(appointment, customer);
  } else if (deposit === 0) {
    await notifyConfirmed(appointment, customer);
  }

  return appointment;
}

/** Marca o sinal como pago e confirma (idempotente — webhook e painel podem chamar). */
export async function confirmPayment(
  appointmentId: string,
  payment?: Awaited<ReturnType<typeof getPayment>>,
  expiredReason?: string,
) {
  if (payment && (
    payment.status !== "approved" ||
    payment.externalReference !== appointmentId ||
    payment.method !== "pix" ||
    payment.currency !== "BRL" ||
    !Number.isSafeInteger(payment.amountCents) ||
    payment.amountCents <= 0
  )) return false;

  const supabase = db();
  let query = supabase
    .from("appointments")
    .update({ status: "confirmed", deposit_paid: true, payment_expires_at: null })
    .eq("id", appointmentId)
    .eq("status", "pending_payment");
  if (payment) query = query.eq("payment_id", payment.id).eq("deposit_cents", payment.amountCents);
  const { data, error } = await query
    .select("*, customers(*)")
    .maybeSingle();
  if (error) throw error;
  if (data) await notifyConfirmed(data as Appointment, (data as { customers: Customer }).customers);
  if (data || !payment || !expiredReason) return Boolean(data);

  const expired = () => supabase.from("appointments")
    .update({ deposit_paid: true, status: "confirmed", payment_expires_at: null, cancelled_at: null, cancel_reason: null })
    .eq("id", appointmentId).eq("payment_id", payment.id).eq("deposit_cents", payment.amountCents)
    .eq("status", "cancelled").eq("cancel_reason", expiredReason).eq("deposit_paid", false);
  const recovered = await expired().gt("starts_at", new Date().toISOString()).select("*, customers(*)").maybeSingle();
  if (recovered.error && recovered.error.code !== "23P01") throw recovered.error;
  if (recovered.data) {
    await notifyConfirmed(recovered.data as Appointment, (recovered.data as { customers: Customer }).customers);
    return true;
  }

  const { error: reviewError } = await supabase.from("appointments")
    .update({ deposit_paid: true })
    .eq("id", appointmentId).eq("payment_id", payment.id).eq("deposit_cents", payment.amountCents)
    .eq("status", "cancelled").eq("cancel_reason", expiredReason).eq("deposit_paid", false);
  if (reviewError) throw reviewError;
  return false;
}

export async function cancelAppointment(id: string, reason: string, byClient: boolean) {
  const { data, error } = await db()
    .from("appointments")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancel_reason: reason })
    .eq("id", id)
    .in("status", ["pending_payment", "confirmed"])
    .select("*, customers(*)")
    .maybeSingle();
  if (error) throw error;
  if (data) await notifyCancelled(data as Appointment, (data as { customers: Customer }).customers, byClient);
  return Boolean(data);
}

/** Remarca mantendo o sinal. A constraint do banco impede sobreposição. */
export async function rescheduleAppointment(id: string, date: string, time: string, byClient = false) {
  const supabase = db();
  const { data: appt } = await supabase.from("appointments").select("*, customers(*)").eq("id", id).single();
  if (!appt || !["pending_payment", "confirmed"].includes(appt.status)) throw new BookingError("Agendamento não pode ser remarcado.");
  if (!(await isSlotAvailable(date, time, appt.duration_min, id))) throw new BookingError("Horário indisponível.");
  const startsAt = localToDate(date, time);
  if (byClient && startsAt.getTime() === Date.parse(appt.starts_at)) return appt as Appointment;
  const endsAt = new Date(startsAt.getTime() + appt.duration_min * 60_000);
  const { data, error } = await supabase
    .from("appointments")
    .update({ starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(), reminder_sent_at: null })
    .eq("id", id)
    .eq("starts_at", appt.starts_at)
    .in("status", ["pending_payment", "confirmed"])
    .select()
    .maybeSingle();
  if (error) {
    if (error.code === "23P01") throw new BookingError("Horário indisponível.");
    throw error;
  }
  if (!data) throw new BookingError("O agendamento foi alterado. Atualize a página e tente novamente.");
  if (byClient) await notifyRescheduled(data as Appointment, appt.customers as Customer, appt.starts_at);
  else if (data.status === "confirmed") await notifyConfirmed(data as Appointment, appt.customers as Customer, { rescheduled: true });
  else notifyAppointmentPush(data as Appointment, appt.customers as Customer, "reschedule");
  return data as Appointment;
}

/** A cliente pode cancelar/remarcar sozinha até X horas antes. */
export function canClientChange(a: Appointment, cancelMinHours: number) {
  return (
    ["pending_payment", "confirmed"].includes(a.status) &&
    Date.parse(a.starts_at) - Date.now() >= cancelMinHours * 3_600_000
  );
}
