import { NextResponse, type NextRequest } from "next/server";
import { confirmPayment } from "@/lib/booking";
import { getPayment, verifyWebhookSignature } from "@/lib/payments";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const dataId = String(body?.data?.id ?? req.nextUrl.searchParams.get("data.id") ?? "");
  const type = body?.type ?? req.nextUrl.searchParams.get("type");
  if (type !== "payment" || !dataId) return NextResponse.json({ ok: true });

  if (!verifyWebhookSignature(req.headers, dataId)) {
    return NextResponse.json({ error: "assinatura inválida" }, { status: 401 });
  }

  // Nunca confia no corpo do webhook: busca o pagamento direto na API.
  const payment = await getPayment(dataId);
  if (payment.status === "approved" && payment.externalReference) {
    await confirmPayment(payment.externalReference);
  }
  return NextResponse.json({ ok: true });
}
