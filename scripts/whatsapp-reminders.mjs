import { createClient } from "@supabase/supabase-js";
import makeWASocket, { Browsers, DisconnectReason, useMultiFileAuthState as loadAuthState } from "baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";
import { toDataURL } from "qrcode";
import { setTimeout as delay } from "node:timers/promises";
import { addDays, fmtDateLong, isValidPhone, localToDate, normalizePhone, timeKey, todayKey } from "../src/lib/format.ts";
import { siteUrl } from "../src/lib/site.ts";
import { bookingPath, matchesWaitlistPeriod } from "../src/lib/booking-links.ts";
import { signPixWorkerRequest } from "../src/lib/pix-worker-auth.ts";
import { APPOINTMENT_MESSAGES_FOLDER, queuedAppointmentMessageSchema, WHATSAPP_BUCKET } from "../src/lib/whatsapp-outbox.ts";

const pairOnly = process.argv.includes("--pair");
const QR_ROTATION_MS = 60_000;
const CODE_DISPLAY_MS = 120_000;
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const whatsappStorage = db.storage.from(WHATSAPP_BUCKET);
const { state, saveCreds } = await loadAuthState(".whatsapp-lurib");
let socket;
let connected = false;
let reconnectDelay = 2000;
let statusWrites = Promise.resolve();
let currentQr;
let codeExpiresAt = 0;
let lastRequestId;
let checkingRequests = false;
const sentMessages = new Set();
const appointmentStatuses = {
  confirmation: ["confirmed"],
  cancellation: ["cancelled"],
  reschedule: ["confirmed", "pending_payment"],
  deposit_pending: ["pending_payment"],
};

function publishStatus(status, { qr, code, expiresAt = Date.now() + 50_000 } = {}) {
  statusWrites = statusWrites.then(async () => {
    const image = qr ? await toDataURL(qr, { width: 320, margin: 4 }) : undefined;
    const { error } = await whatsappStorage.upload(
      "status.json", JSON.stringify({ status, expiresAt, image, code }),
      { upsert: true, contentType: "application/json", cacheControl: "0" },
    );
    if (error) throw error;
  }).catch(() => console.error("Falha ao atualizar o status no painel."));
}

async function checkPairingRequest() {
  if (checkingRequests || !currentQr || connected || codeExpiresAt > Date.now()) return;
  checkingRequests = true;
  const client = socket;
  try {
    const { data, error } = await whatsappStorage
      .download("request.json", {}, { cache: "no-store" });
    if (error || socket !== client || !currentQr || connected) return;
    const request = JSON.parse(await data.text());
    if (!request || typeof request.id !== "string" || request.id === lastRequestId ||
      !(request.expiresAt > Date.now()) || !/^55[1-9]\d{9,10}$/.test(request.phone)) return;
    lastRequestId = request.id;
    if (socket !== client || !currentQr || connected) return;
    const code = await client.requestPairingCode(request.phone);
    if (socket !== client || !currentQr || connected) return;
    codeExpiresAt = Date.now() + CODE_DISPLAY_MS;
    publishStatus("code", { code, expiresAt: codeExpiresAt });
  } catch {
    if (socket === client && currentQr && !connected) publishStatus("code_error", currentQr);
    console.error("Falha ao gerar o código de pareamento.");
  } finally {
    checkingRequests = false;
  }
}

function connect() {
  const connectionSocket = makeWASocket({
    auth: state,
    browser: Browsers.windows("Lurib Lash"),
    logger: pino({ level: "silent" }),
    markOnlineOnConnect: false,
    syncFullHistory: false,
    qrTimeout: QR_ROTATION_MS,
  });
  socket = connectionSocket;
  connectionSocket.ev.on("creds.update", () => {
    // Baileys emits provisional credentials before the phone approves the link.
    if (state.creds.me?.name === "~" && !state.creds.account) return;
    saveCreds().catch(() => console.error("Falha ao salvar a sessão do WhatsApp."));
  });
  connectionSocket.ev.on("connection.update", ({ connection, qr, lastDisconnect }) => {
    if (qr) {
      currentQr = { qr, expiresAt: Date.now() + QR_ROTATION_MS };
      if (codeExpiresAt <= Date.now()) publishStatus("waiting", currentQr);
      console.log("No seu celular, abra WhatsApp → Dispositivos conectados → Conectar dispositivo.");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "open") {
      connected = true;
      currentQr = undefined;
      codeExpiresAt = 0;
      reconnectDelay = 2000;
      publishStatus(pairOnly ? "paired" : "active");
      console.log(pairOnly ? "WhatsApp conectado. Modo de pareamento, sem envios." : "WhatsApp conectado. Avisos de agendamento e lembretes ativados.");
    }
    if (connection === "close") {
      const wasPairing = Boolean(currentQr);
      connected = false;
      currentQr = undefined;
      codeExpiresAt = 0;
      if (state.creds.me?.name === "~" && !state.creds.account) {
        delete state.creds.me;
        delete state.creds.pairingCode;
      }
      publishStatus("offline");
      const status = lastDisconnect?.error?.output?.statusCode;
      if (status === DisconnectReason.loggedOut || status === DisconnectReason.connectionReplaced) {
        console.error("A sessão foi encerrada. Verifique os dispositivos conectados antes de reiniciar.");
        process.exitCode = 1;
        controller.abort();
        return;
      }
      if (status === DisconnectReason.restartRequired || (wasPairing && status === DisconnectReason.timedOut)) {
        setTimeout(connect, 0);
        return;
      }
      console.info(`WhatsApp desconectado (código ${status ?? "desconhecido"}). Reconectando.`);
      setTimeout(connect, reconnectDelay);
      reconnectDelay = Math.min(reconnectDelay * 2, 60_000);
    }
  });
}

async function sendAppointmentMessages() {
  if (!connected) return;
  const client = socket;
  const { data: files, error } = await whatsappStorage.list(APPOINTMENT_MESSAGES_FOLDER, {
    limit: 50,
    sortBy: { column: "name", order: "asc" },
  });
  if (error) throw error;

  for (const file of files) {
    if (!connected || client !== socket) return;
    const key = /^\d{13}-([a-f0-9-]{36})\.json$/.exec(file.name)?.[1];
    if (!key) continue;
    const path = `${APPOINTMENT_MESSAGES_FOLDER}/${file.name}`;
    try {
      const { data, error: downloadError } = await whatsappStorage.download(path);
      if (downloadError) throw downloadError;
      const parsed = queuedAppointmentMessageSchema.safeParse(JSON.parse(await data.text()));
      if (!parsed.success) throw new Error("Mensagem inválida");
      const { event, appointmentId, startsAt, phone, message } = parsed.data;

      if (!sentMessages.has(key) && (event === "cancellation" || Date.parse(startsAt) > Date.now())) {
        const [target] = await client.onWhatsApp(phone) ?? [];
        const { data: appointment, error: appointmentError } = await db.from("appointments")
          .select("id, payment_expires_at").eq("id", appointmentId).eq("starts_at", startsAt)
          .in("status", appointmentStatuses[event]).maybeSingle();
        if (appointmentError) throw appointmentError;
        if (!connected || client !== socket) return;
        const depositExpired = event === "deposit_pending" && appointment?.payment_expires_at &&
          Date.parse(appointment.payment_expires_at) <= Date.now();
        const paymentChecked = event !== "deposit_pending" || (
          appointment && target?.exists && !depositExpired && await reconcilePixOnSite(appointmentId) === "awaiting"
        );
        if (appointment && target?.exists && !depositExpired && paymentChecked && connected && client === socket) {
          const messageId = "3EB0" + key.replaceAll("-", "").toUpperCase();
          if (!await client.sendMessage(target.jid, { text: message }, { messageId })) throw new Error("Envio sem retorno");
          sentMessages.add(key);
        }
      }

      const { error: removeError } = await whatsappStorage.remove([path]);
      if (removeError) throw removeError;
      sentMessages.delete(key);
    } catch {
      console.error("Falha ao processar um aviso de agendamento. A rotina tentará novamente.");
    }
  }
}

async function sendExpiredDepositFollowups() {
  if (!connected) return;
  const site = siteUrl();
  if (!site.startsWith("https://")) return;

  const { error: expiryError } = await db.rpc("expire_pending_payments");
  if (expiryError) throw expiryError;

  const cutoff = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
  const { data: appointments, error } = await db.from("appointments")
    .select("id, customer_id, service_id, service_name, payment_expires_at, customers(name, phone)")
    .eq("status", "cancelled")
    .eq("cancel_reason", "Pagamento do sinal não realizado no prazo")
    .eq("deposit_paid", false)
    .gte("payment_expires_at", cutoff)
    .is("deposit_expiry_followup_sent_at", null)
    .order("payment_expires_at");
  if (error) throw error;

  for (const appointment of appointments) {
    if (!connected) break;
    const client = socket;
    try {
      const phone = normalizePhone(appointment.customers?.phone ?? "");
      if (!isValidPhone(phone)) continue;
      const [target] = await client.onWhatsApp(phone) ?? [];
      if (!target?.exists) continue;

      const { data: newBooking, error: bookingError } = await db.from("appointments")
        .select("id").eq("customer_id", appointment.customer_id)
        .in("status", ["pending_payment", "confirmed"])
        .gt("starts_at", new Date().toISOString()).limit(1).maybeSingle();
      if (bookingError) throw bookingError;
      if (newBooking || !connected || client !== socket) continue;

      const { data: pending, error: pendingError } = await db.from("appointments")
        .select("id").eq("id", appointment.id).eq("status", "cancelled")
        .eq("deposit_paid", false).is("deposit_expiry_followup_sent_at", null).maybeSingle();
      if (pendingError) throw pendingError;
      if (!pending || !connected || client !== socket) continue;
      if (await reconcilePixOnSite(appointment.id) !== "expired" || !connected || client !== socket) continue;

      const name = appointment.customers.name.trim().split(/\s+/)[0];
      const message = [
        `Oi, ${name}! O prazo para pagar o sinal de ${appointment.service_name} terminou e o horário foi liberado. 💜`,
        "",
        `Se quiser escolher outro horário, veja a agenda: ${site}${bookingPath(appointment.service_id)}`,
      ].join("\n");
      const messageId = "3EB1" + appointment.id.replaceAll("-", "").toUpperCase();
      if (!await client.sendMessage(target.jid, { text: message }, { messageId })) throw new Error("Envio sem retorno");

      const { error: updateError } = await db.from("appointments")
        .update({ deposit_expiry_followup_sent_at: new Date().toISOString() }).eq("id", appointment.id);
      if (updateError) {
        console.error("Follow-up enviado, mas o registro falhou. Rotina interrompida para evitar repetição.");
        process.exit(1);
      }
      await delay(3000);
    } catch {
      console.error("Falha ao processar um follow-up de sinal vencido. A rotina tentará novamente.");
    }
  }
}

async function sendDepositReminders() {
  const site = siteUrl();
  if (!connected || !site.startsWith("https://")) return;

  const { data: appointments, error } = await db.from("appointments")
    .select("id, manage_token, service_name, payment_expires_at, customers(name, phone)")
    .eq("status", "pending_payment").eq("deposit_paid", false)
    .is("deposit_reminder_sent_at", null)
    .gt("payment_expires_at", new Date().toISOString())
    .lte("payment_expires_at", new Date(Date.now() + 10 * 60_000).toISOString());
  if (error) throw error;

  for (const appointment of appointments) {
    if (!connected) return;
    const client = socket;
    try {
      const phone = normalizePhone(appointment.customers?.phone ?? "");
      if (!isValidPhone(phone)) continue;
      const [target] = await client.onWhatsApp(phone) ?? [];
      if (!target?.exists) continue;
      const { data: pending, error } = await db.from("appointments")
        .select("id").eq("id", appointment.id).eq("status", "pending_payment")
        .eq("deposit_paid", false).is("deposit_reminder_sent_at", null)
        .gt("payment_expires_at", new Date().toISOString()).maybeSingle();
      if (error) throw error;
      if (!pending || !connected || client !== socket) continue;
      if (await reconcilePixOnSite(appointment.id) !== "awaiting" || !connected || client !== socket) continue;

      const name = appointment.customers.name.trim().split(/\s+/)[0];
      const expires = timeKey(appointment.payment_expires_at);
      const message = `Oi, ${name}! O Pix do sinal de ${appointment.service_name} vence às ${expires}. 💜\n\nPara manter seu horário, pague pelo link: ${site}/agendamento/${appointment.id}?t=${appointment.manage_token}`;
      await sendAndRecord(client, target.jid, message, "3EB2", "appointments", appointment.id, "deposit_reminder_sent_at");
    } catch {
      console.error("Falha ao processar um lembrete de sinal. A rotina tentará novamente.");
    }
  }
}

async function sendWaitlistNotices() {
  const site = siteUrl();
  if (!connected || !site.startsWith("https://")) return;
  const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data: entries, error } = await db.from("waitlist_entries")
    .select("id, service_id, phone, period, services(name, active)").is("notified_at", null)
    .gte("created_at", cutoff).order("created_at");
  if (error) throw error;
  const availability = new Map();
  const from = todayKey();
  const to = addDays(from, 6);

  for (const entry of entries) {
    if (!connected) return;
    if (!entry.services?.active) continue;
    const client = socket;
    try {
      if (!availability.has(entry.service_id)) {
        const query = new URLSearchParams({ serviceId: entry.service_id, from, to });
        const response = await fetch(`${site}/api/availability?${query}`, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) throw new Error("Agenda indisponível");
        const { days } = await response.json();
        availability.set(entry.service_id, days);
      }
      const days = availability.get(entry.service_id);
      const day = Object.keys(days).find((key) => days[key].some((time) => matchesWaitlistPeriod(time, entry.period)));
      if (!day) continue;
      const [target] = await client.onWhatsApp(entry.phone) ?? [];
      if (!target?.exists || !connected || client !== socket) continue;
      const message = `Oi! Abriu um horário para ${entry.services.name} no período que você escolheu. 💜\n\nConfira a disponibilidade e reserve aqui: ${site}${bookingPath(entry.service_id, day)}`;
      await sendAndRecord(client, target.jid, message, "3EB3", "waitlist_entries", entry.id, "notified_at");
    } catch {
      console.error("Falha ao processar um aviso da lista de espera. A rotina tentará novamente.");
    }
  }
}

async function sendAndRecord(client, jid, text, prefix, table, id, column) {
  const messageId = prefix + id.replaceAll("-", "").toUpperCase();
  if (!await client.sendMessage(jid, { text }, { messageId })) throw new Error("Envio sem retorno");
  const { error } = await db.from(table).update({ [column]: new Date().toISOString() }).eq("id", id);
  if (error) {
    console.error("Aviso enviado, mas o registro falhou. Rotina interrompida para evitar repetição.");
    process.exit(1);
  }
  await delay(3000);
}

async function reconcilePixOnSite(appointmentId) {
  const site = siteUrl();
  if (!site.startsWith("https://") || !SUPABASE_SERVICE_ROLE_KEY) throw new Error("Conciliação Pix não configurada");
  const body = JSON.stringify(appointmentId ? { appointmentId } : {});
  const timestamp = String(Date.now());
  const response = await fetch(`${site}/api/cron/reconcile-pix`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Pix-Worker-Timestamp": timestamp,
      "X-Pix-Worker-Signature": signPixWorkerRequest(SUPABASE_SERVICE_ROLE_KEY, timestamp, body),
    },
    body,
    signal: AbortSignal.timeout(appointmentId ? 10_000 : 70_000),
  });
  if (!response.ok) throw new Error("Conciliação Pix indisponível");
  return (await response.json()).payment;
}

async function sendReminders() {
  if (!connected || timeKey(new Date()) < "09:00") return;

  const tomorrow = addDays(todayKey(), 1);
  const { data: appointments, error } = await db.from("appointments")
    .select("id, starts_at, service_name, customers(name, phone)")
    .eq("status", "confirmed")
    .is("reminder_sent_at", null)
    .gte("starts_at", localToDate(tomorrow, "00:00").toISOString())
    .lt("starts_at", localToDate(addDays(tomorrow, 1), "00:00").toISOString())
    .order("starts_at");
  if (error) throw error;
  if (!appointments.length) return;

  const { data: settings, error: settingsError } = await db.from("settings").select("address").eq("id", 1).single();
  if (settingsError) throw settingsError;

  for (const appointment of appointments) {
    if (!connected) break;
    try {
      const phone = normalizePhone(appointment.customers?.phone ?? "");
      if (!/^55\d{10,11}$/.test(phone)) continue;
      const service = appointment.service_name;
      const when = `${fmtDateLong(appointment.starts_at)} às ${timeKey(appointment.starts_at)}`;
      const name = appointment.customers.name.trim().split(/\s+/)[0];
      const message = [
        `Oi, ${name}! Passando para lembrar do seu horário de amanhã 💜`,
        `${service} · ${when}`,
        settings.address,
        "Lembre-se de vir sem maquiagem nos olhos. Até lá!\nLurib Lash",
      ].filter(Boolean).join("\n");
      const client = socket;
      const [target] = await client.onWhatsApp(phone) ?? [];
      if (!target?.exists) continue;
      const { data: pending, error: pendingError } = await db.from("appointments")
        .select("id").eq("id", appointment.id).eq("status", "confirmed")
        .eq("starts_at", appointment.starts_at).is("reminder_sent_at", null).maybeSingle();
      if (pendingError) throw pendingError;
      if (!pending || !connected || client !== socket) continue;
      if (!await client.sendMessage(target.jid, { text: message })) throw new Error("Envio sem retorno");
      const { error: updateError } = await db.from("appointments")
        .update({ reminder_sent_at: new Date().toISOString() })
        .eq("id", appointment.id).eq("starts_at", appointment.starts_at);
      if (updateError) {
        console.error("Mensagem processada, mas o registro do envio falhou. Rotina interrompida para evitar repetição.");
        process.exit(1);
      }
      await delay(3000);
    } catch {
      console.error("Falha ao processar um lembrete. A rotina tentará novamente.");
    }
  }
}

const controller = new AbortController();
publishStatus("offline");
setInterval(() => {
  if (currentQr && codeExpiresAt && codeExpiresAt <= Date.now()) {
    codeExpiresAt = 0;
    publishStatus("waiting", currentQr);
  }
  void checkPairingRequest();
}, 3000).unref();
setInterval(() => {
  if (connected) publishStatus(pairOnly ? "paired" : "active");
}, 20_000).unref();
connect();
let nextReminderCheckAt = 0;
while (!pairOnly && !controller.signal.aborted) {
  try {
    await sendAppointmentMessages();
  } catch {
    console.error("Falha ao consultar os avisos de agendamento. A rotina tentará novamente.");
  }
  if (Date.now() >= nextReminderCheckAt) {
    nextReminderCheckAt = Date.now() + 60_000;
    for (const send of [reconcilePixOnSite, sendDepositReminders, sendExpiredDepositFollowups, sendWaitlistNotices, sendReminders]) {
      try {
        await send();
      } catch {
        console.error(`Falha ao executar ${send.name}. A rotina tentará novamente.`);
      }
    }
  }
  await delay(15_000, undefined, { signal: controller.signal }).catch(() => {});
}
