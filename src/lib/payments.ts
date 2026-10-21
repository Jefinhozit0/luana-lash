import "server-only";
import crypto from "node:crypto";
import { siteUrl } from "./site";

const MP_API = "https://api.mercadopago.com";

/** Sem MP_ACCESS_TOKEN o sinal é pago na chave Pix da Luana e confirmado manualmente no painel. */
export function mercadoPagoEnabled() {
  return Boolean(process.env.MP_ACCESS_TOKEN);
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
      notification_url: site?.startsWith("https://") ? `${site}/api/webhooks/mercadopago` : undefined,
      payer: { email: opts.email, first_name: firstName, last_name: rest.join(" ") || undefined },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Mercado Pago: ${res.status} ${JSON.stringify(data)}`);
  return {
    id: String(data.id),
    qrCode: data.point_of_interaction.transaction_data.qr_code,
    qrBase64: data.point_of_interaction.transaction_data.qr_code_base64,
  };
}

export async function getPayment(id: string): Promise<{ status: string; externalReference: string | null }> {
  const res = await fetch(`${MP_API}/v1/payments/${id}`, {
    headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Mercado Pago: ${res.status}`);
  const data = await res.json();
  return { status: data.status, externalReference: data.external_reference ?? null };
}

/** Valida a assinatura x-signature do webhook (somente se MP_WEBHOOK_SECRET estiver definido). */
export function verifyWebhookSignature(headers: Headers, dataId: string): boolean {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return true;
  const parts = Object.fromEntries(
    (headers.get("x-signature") ?? "").split(",").map((p) => p.trim().split("=") as [string, string]),
  );
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${headers.get("x-request-id") ?? ""};ts:${parts.ts};`;
  const expected = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
  return expected.length === parts.v1.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
}
