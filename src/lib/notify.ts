import "server-only";
import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { getSettings } from "./data";
import { fmtDateLong, fmtMoney, isValidPhone, normalizePhone, timeKey } from "./format";
import { db } from "./supabase/admin";
import type { Appointment, Customer } from "./types";
import { APPOINTMENT_MESSAGES_FOLDER, WHATSAPP_BUCKET, type QueuedAppointmentMessage } from "./whatsapp-outbox";
import { siteUrl } from "./site";
import { pushPublicKey, sendAppointmentPush } from "./push";

const site = siteUrl;
const firstName = (name: string) => name.trim().split(/\s+/)[0];
const lines = (...l: (string | null | false)[]) => l.filter((x) => x !== null && x !== false).join("\n");

export function manageUrl(a: Pick<Appointment, "id" | "manage_token">) {
  return `${site()}/agendamento/${a.id}?t=${a.manage_token}`;
}

export function confirmationMessage(a: Appointment, c: Customer, address: string) {
  return lines(
    `Olá, ${firstName(c.name)}! 💜`,
    `Seu horário está *confirmado*:`,
    ``,
    `✨ ${a.service_name}`,
    `📅 ${fmtDateLong(a.starts_at)} às ${timeKey(a.starts_at)}`,
    a.deposit_paid && a.deposit_cents > 0 && `💳 Sinal pago: ${fmtMoney(a.deposit_cents)}`,
    !!address && `📍 ${address}`,
    ``,
    `Ver ou remarcar: ${manageUrl(a)}`,
    `Luana Ribeiro · Lash Designer`,
  );
}

export function reminderMessage(a: Appointment, c: Customer, address: string) {
  return lines(
    `Oi, ${firstName(c.name)}! Passando para lembrar do seu horário 💜`,
    ``,
    `✨ ${a.service_name}`,
    `📅 ${fmtDateLong(a.starts_at)} às ${timeKey(a.starts_at)}`,
    !!address && `📍 ${address}`,
    ``,
    `Lembre-se de vir sem maquiagem nos olhos. Até lá!`,
  );
}

export function maintenanceMessage(c: Customer) {
  return lines(
    `Oi, ${firstName(c.name)}! 💜`,
    `Está chegando a hora da manutenção dos seus cílios para eles continuarem lindos.`,
    `Agende pelo link: ${site()}/agendar`,
  );
}

export function notifyAppointmentPush(
  a: Appointment,
  c: Customer,
  event: QueuedAppointmentMessage["event"],
) {
  if (pushPublicKey()) {
    const customerTitles = {
      confirmation: "Agendamento confirmado",
      deposit_pending: "Sinal pendente",
      cancellation: "Agendamento cancelado",
      reschedule: "Agendamento remarcado",
    };
    const adminTitles = { ...customerTitles, confirmation: "Novo agendamento confirmado", deposit_pending: "Nova reserva aguardando sinal" };
    const title = customerTitles[event];
    after(async () => {
      await sendAppointmentPush(a.id, `${event}:${a.starts_at}`, c.user_id,
        { title, body: "Abra Minha conta para consultar os detalhes." },
        { title: adminTitles[event], body: "Abra a agenda para consultar os detalhes." },
      );
    });
  }
}

async function queueAppointmentMessages(
  a: Appointment,
  c: Customer,
  event: QueuedAppointmentMessage["event"],
  customerMessage: (address: string) => string,
  businessMessage?: string,
) {
  try {
    const settings = await getSettings();
    const customerPhone = normalizePhone(c.phone);
    const businessPhone = normalizePhone(settings.whatsapp);
    const messages = [{ phone: customerPhone, message: customerMessage(settings.address) }];
    if (businessMessage && businessPhone && businessPhone !== customerPhone) {
      messages.push({ phone: businessPhone, message: businessMessage });
    }

    const bucket = db().storage.from(WHATSAPP_BUCKET);
    for (const { phone, message } of messages) {
      if (!isValidPhone(phone)) continue;
      const payload: QueuedAppointmentMessage = { event, appointmentId: a.id, startsAt: a.starts_at, phone, message };
      const path = `${APPOINTMENT_MESSAGES_FOLDER}/${Date.now()}-${randomUUID()}.json`;
      const { error } = await bucket.upload(path, JSON.stringify(payload), { contentType: "application/json" });
      if (error) console.error("[whatsapp] Falha ao colocar a mensagem na fila.", event, a.id, error.name);
    }
  } catch {
    console.error("[whatsapp] Falha ao preparar a mensagem.", event, a.id);
  }
}

export async function notifyConfirmed(a: Appointment, c: Customer, options?: {
  whatsapp?: boolean;
  rescheduled?: boolean;
}) {
  notifyAppointmentPush(a, c, options?.rescheduled ? "reschedule" : "confirmation");
  if (options?.whatsapp === false) return;
  const when = `${fmtDateLong(a.starts_at)} às ${timeKey(a.starts_at)}`;
  await queueAppointmentMessages(a, c, "confirmation", (address) => confirmationMessage(a, c, address),
    `📌 Novo agendamento confirmado\n${c.name} · ${a.service_name}\n${when}`);
}

export async function notifyDepositPending(a: Appointment, c: Customer) {
  notifyAppointmentPush(a, c, "deposit_pending");
  await queueAppointmentMessages(a, c, "deposit_pending", () => lines(
    `Oi, ${firstName(c.name)}! Seu horário está reservado e aguarda o pagamento do sinal. 💜`,
    "",
    `✨ ${a.service_name}`,
    `📅 ${fmtDateLong(a.starts_at)} às ${timeKey(a.starts_at)}`,
    `💳 Sinal pendente: ${fmtMoney(a.deposit_cents)}`,
    a.payment_expires_at && `Pague até ${fmtDateLong(a.payment_expires_at)} às ${timeKey(a.payment_expires_at)}.`,
    "",
    `Para confirmar seu atendimento, veja os dados do Pix aqui: ${manageUrl(a)}`,
  ));
}

export async function notifyCancelled(a: Appointment, c: Customer, byClient: boolean) {
  notifyAppointmentPush(a, c, "cancellation");
  const when = `${fmtDateLong(a.starts_at)} às ${timeKey(a.starts_at)}`;
  await queueAppointmentMessages(
    a, c, "cancellation",
    () => `Oi, ${firstName(c.name)}. Seu horário de ${a.service_name} (${when}) foi cancelado. Qualquer dúvida, é só chamar. 💜`,
    byClient ? `❌ Agendamento cancelado pela cliente\n${c.name} · ${a.service_name}\n${when}` : undefined,
  );
}

export async function notifyRescheduled(a: Appointment, c: Customer, previousStartsAt: string) {
  notifyAppointmentPush(a, c, "reschedule");
  const oldTime = `${fmtDateLong(previousStartsAt)} às ${timeKey(previousStartsAt)}`;
  const newTime = `${fmtDateLong(a.starts_at)} às ${timeKey(a.starts_at)}`;
  const change = `Horário anterior: ${oldTime}\nNovo horário: ${newTime}`;
  await queueAppointmentMessages(
    a, c, "reschedule",
    () => `Oi, ${firstName(c.name)}! Seu horário de ${a.service_name} foi remarcado. 💜\n\n${change}\n\nVer agendamento: ${manageUrl(a)}`,
    `📅 Agendamento remarcado pela cliente\n${c.name} · ${a.service_name}\n${change}`,
  );
}
