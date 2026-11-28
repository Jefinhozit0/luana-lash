import "server-only";
import { randomUUID } from "node:crypto";
import { getSettings } from "./data";
import { fmtDateLong, fmtMoney, isValidPhone, normalizePhone, timeKey } from "./format";
import { db } from "./supabase/admin";
import type { Appointment, Customer } from "./types";
import { sendWhatsApp } from "./whatsapp";
import { CONFIRMATION_FOLDER, WHATSAPP_BUCKET, type QueuedConfirmation } from "./whatsapp-outbox";
import { siteUrl } from "./site";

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

export async function notifyConfirmed(a: Appointment, c: Customer) {
  try {
    const settings = await getSettings();
    const customerPhone = normalizePhone(c.phone);
    const businessPhone = normalizePhone(settings.whatsapp);
    const messages = [{ phone: customerPhone, message: confirmationMessage(a, c, settings.address) }];
    if (businessPhone && businessPhone !== customerPhone) {
      messages.push({
        phone: businessPhone,
        message: `📌 Novo agendamento confirmado\n${c.name} · ${a.service_name}\n${fmtDateLong(a.starts_at)} às ${timeKey(a.starts_at)}`,
      });
    }

    const bucket = db().storage.from(WHATSAPP_BUCKET);
    for (const { phone, message } of messages) {
      if (!isValidPhone(phone)) continue;
      const payload: QueuedConfirmation = { appointmentId: a.id, startsAt: a.starts_at, phone, message };
      const path = `${CONFIRMATION_FOLDER}/${Date.now()}-${randomUUID()}.json`;
      const { error } = await bucket.upload(path, JSON.stringify(payload), { contentType: "application/json" });
      if (error) console.error("[whatsapp] Falha ao colocar a confirmação na fila.", a.id, error.name);
    }
  } catch {
    console.error("[whatsapp] Falha ao preparar a confirmação.", a.id);
  }
}

export async function notifyCancelled(a: Appointment, c: Customer, byClient: boolean) {
  const settings = await getSettings();
  const when = `${fmtDateLong(a.starts_at)} às ${timeKey(a.starts_at)}`;
  if (byClient) {
    if (settings.whatsapp) await sendWhatsApp(settings.whatsapp, `❌ Cancelado pela cliente\n${c.name} · ${a.service_name}\n${when}`);
  } else {
    await sendWhatsApp(c.phone, `Oi, ${firstName(c.name)}. Seu horário de ${a.service_name} (${when}) foi cancelado. Qualquer dúvida, é só chamar. 💜`);
  }
}
