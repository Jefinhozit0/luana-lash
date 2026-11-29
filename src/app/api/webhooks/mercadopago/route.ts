import { NextResponse, type NextRequest } from "next/server";
import { reconcilePix } from "@/lib/pix-reconciliation";
import { getPayment, verifyWebhookSignature } from "@/lib/payments";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const dataId = req.nextUrl.searchParams.get("data.id") ?? "";
  const type = body?.type ?? req.nextUrl.searchParams.get("type");
  if (type !== "payment") return NextResponse.json({ ok: true });

  if (!/^\d+$/.test(dataId) || !verifyWebhookSignature(req.headers, dataId)) {
    return NextResponse.json({ error: "assinatura inválida" }, { status: 401 });
  }

  // Nunca confia no corpo do webhook: busca o pagamento direto na API.
  const payment = await getPayment(dataId);
  if (typeof payment.externalReference === "string" &&
      /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(payment.externalReference)) {
    await reconcilePix(payment.externalReference, payment);
  }
  return NextResponse.json({ ok: true });
}
