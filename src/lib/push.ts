import "server-only";
import { createHash } from "node:crypto";
import { sendNotification } from "web-push";
import { db } from "./supabase/admin";

export function pushPublicKey() {
  const { WEB_PUSH_PUBLIC_KEY, WEB_PUSH_PRIVATE_KEY, WEB_PUSH_SUBJECT } = process.env;
  return WEB_PUSH_PRIVATE_KEY && WEB_PUSH_SUBJECT ? WEB_PUSH_PUBLIC_KEY : undefined;
}

export function isPushEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.port && !url.username && !url.password && !url.hash &&
      (url.hostname === "fcm.googleapis.com" ||
        url.hostname === "updates.push.services.mozilla.com" ||
        url.hostname.endsWith(".push.apple.com") ||
        url.hostname.endsWith(".notify.windows.com"));
  } catch {
    return false;
  }
}

type Notice = { title: string; body: string };

export async function sendAppointmentPush(
  appointmentId: string,
  event: string,
  customerUserId: string | null,
  customerNotice: Notice,
  adminNotice?: Notice,
) {
  const publicKey = pushPublicKey();
  if (!publicKey) return false;

  try {
    const supabase = db();
    const admins = new Set<string>();
    if (adminNotice) {
      const { data, error } = await supabase.from("profiles").select("id").eq("role", "admin");
      if (error) throw error;
      for (const profile of data) admins.add(profile.id);
    }
    const ids = new Set(admins);
    if (customerUserId) ids.add(customerUserId);
    if (!ids.size) return false;

    const { data, error } = await supabase.from("push_subscriptions")
      .select("endpoint, p256dh, auth, user_id").in("user_id", [...ids]);
    if (error) throw error;
    const tag = createHash("sha256").update(`${appointmentId}:${event}`).digest("base64url").slice(0, 32);
    const sent = await Promise.all(data.map(async ({ endpoint, p256dh, auth, user_id }) => {
      if (!isPushEndpoint(endpoint)) return false;
      const isAdmin = admins.has(user_id);
      const notice = isAdmin ? adminNotice : customerNotice;
      const path = isAdmin ? "/admin/agenda" : "/minha-conta";
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify({ ...notice, path, tag }), {
          TTL: 3600,
          topic: tag,
          timeout: 5000,
          vapidDetails: {
            subject: process.env.WEB_PUSH_SUBJECT!,
            publicKey,
            privateKey: process.env.WEB_PUSH_PRIVATE_KEY!,
          },
        });
        return true;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          const result = await supabase.from("push_subscriptions").delete()
            .eq("endpoint", endpoint).eq("user_id", user_id).eq("p256dh", p256dh).eq("auth", auth);
          if (!result.error) return false;
        }
        console.error("[push] Falha no envio.", event, status);
        return false;
      }
    }));
    return sent.some(Boolean);
  } catch {
    console.error("[push] Falha ao preparar notificações.", event);
    return false;
  }
}
