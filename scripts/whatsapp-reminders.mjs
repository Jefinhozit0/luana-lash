import { createClient } from "@supabase/supabase-js";
import makeWASocket, { Browsers, DisconnectReason, useMultiFileAuthState as loadAuthState } from "baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";
import { toDataURL } from "qrcode";
import { setTimeout as delay } from "node:timers/promises";
import { addDays, fmtDateLong, localToDate, normalizePhone, timeKey, todayKey } from "../src/lib/format.ts";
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
        if (appointment && target?.exists && !depositExpired) {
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
    try {
      await sendReminders();
    } catch {
      console.error("Falha ao consultar os lembretes. A rotina tentará novamente.");
    }
  }
  await delay(15_000, undefined, { signal: controller.signal }).catch(() => {});
}
