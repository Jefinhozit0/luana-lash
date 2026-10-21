import "server-only";
import { getSettings } from "./data";
import { fmtDateLong, fmtMoney, timeKey } from "./format";
import type { Appointment, Customer } from "./types";
import { sendWhatsApp } from "./whatsapp";

const site = () => process.env.NEXT_PUBLIC_SITE_URL ?? "";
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
  const settings = await getSettings();
  await sendWhatsApp(c.phone, confirmationMessage(a, c, settings.address));
  if (settings.whatsapp) {
    await sendWhatsApp(
      settings.whatsapp,
      `📌 Novo agendamento confirmado\n${c.name} · ${a.service_name}\n${fmtDateLong(a.starts_at)} às ${timeKey(a.starts_at)}`,
    );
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
