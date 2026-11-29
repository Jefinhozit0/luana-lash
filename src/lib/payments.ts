import "server-only";
import crypto from "node:crypto";
import { siteUrl } from "./site";

const MP_API = "https://api.mercadopago.com";

/** Sem MP_ACCESS_TOKEN o sinal é pago na chave Pix da Luana e confirmado manualmente no painel. */
export function mercadoPagoEnabled() {
  return Boolean(process.env.MP_ACCESS_TOKEN?.trim());
}

export type PixCharge = { id: string; qrCode: string; qrBase64: string };

export async function createPixCharge(opts: {
  amountCents: number;
  description: string;
  email: string;
  name: string;
  externalReference: string;
  expiresAt: Date;
}): Promise<PixCharge> {
  const [firstName, ...rest] = opts.name.trim().split(/\s+/);
  const site = siteUrl();
  const res = await fetch(`${MP_API}/v1/payments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": opts.externalReference,
    },
    body: JSON.stringify({
      transaction_amount: opts.amountCents / 100,
      description: opts.description,
      payment_method_id: "pix",
      external_reference: opts.externalReference,
      date_of_expiration: opts.expiresAt.toISOString().replace("Z", "-00:00"),
      notification_url: site.startsWith("https://") ? `${site}/api/webhooks/mercadopago?source_news=webhooks` : undefined,
      payer: { email: opts.email, first_name: firstName, last_name: rest.join(" ") || undefined },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Mercado Pago: ${res.status}`);
  const transaction = data.point_of_interaction?.transaction_data;
  if (!data.id || !transaction?.qr_code || !transaction.qr_code_base64) {
    throw new Error("Mercado Pago não retornou o QR Code Pix.");
  }
  return {
    id: String(data.id),
    qrCode: transaction.qr_code,
    qrBase64: transaction.qr_code_base64,
  };
}

export async function getPayment(id: string) {
  const res = await fetch(`${MP_API}/v1/payments/${id}`, {
    headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` },
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`Mercado Pago: ${res.status}`);
  const data = await res.json();
  return {
    id: String(data.id),
    status: data.status,
    externalReference: data.external_reference,
    amountCents: Math.round(Number(data.transaction_amount) * 100),
    currency: data.currency_id,
    method: data.payment_method_id,
  };
}

/** Valida a assinatura x-signature do webhook. */
export function verifyWebhookSignature(headers: Headers, dataId: string): boolean {
  const secret = process.env.MP_WEBHOOK_SECRET?.trim();
  const requestId = headers.get("x-request-id");
  if (!secret || !requestId) return false;
  const parts = Object.fromEntries(
    (headers.get("x-signature") ?? "").split(",").map((p) => p.trim().split("=") as [string, string]),
  );
  if (!/^\d+$/.test(parts.ts ?? "") || !/^[a-f\d]{64}$/i.test(parts.v1 ?? "")) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  const expected = crypto.createHmac("sha256", secret).update(manifest).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(parts.v1, "hex"));
}
