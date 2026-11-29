import { NextResponse } from "next/server";
import { reconcileOutstandingPix, reconcilePix } from "@/lib/pix-reconciliation";

export const maxDuration = 90;

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (body?.appointmentId === undefined) {
    await reconcileOutstandingPix();
    return NextResponse.json({ ok: true });
  }
  if (typeof body.appointmentId !== "string" || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(body.appointmentId)) {
    return NextResponse.json({ error: "Agendamento inválido" }, { status: 400 });
  }
  return NextResponse.json({ payment: await reconcilePix(body.appointmentId) });
}
