import "server-only";
import { normalizePhone } from "./format";

/**
 * Envio automático de WhatsApp via Z-API (https://z-api.io).
 * Sem as variáveis ZAPI_* configuradas, apenas registra no log e retorna false —
 * o painel continua oferecendo botões de envio manual (wa.me).
 */
export function whatsappEnabled() {
  return Boolean(process.env.ZAPI_INSTANCE_ID && process.env.ZAPI_TOKEN);
}

export async function sendWhatsApp(phone: string, message: string): Promise<boolean> {
  if (!whatsappEnabled()) {
    console.info(`[whatsapp:desligado] para ${phone}:\n${message}`);
    return false;
  }
  try {
    const res = await fetch(
      `https://api.z-api.io/instances/${process.env.ZAPI_INSTANCE_ID}/token/${process.env.ZAPI_TOKEN}/send-text`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.ZAPI_CLIENT_TOKEN ? { "Client-Token": process.env.ZAPI_CLIENT_TOKEN } : {}),
        },
        body: JSON.stringify({ phone: normalizePhone(phone), message }),
      },
    );
    if (!res.ok) console.error("[whatsapp] falha", res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error("[whatsapp] erro", e);
    return false;
  }
}
