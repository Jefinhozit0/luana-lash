import { NextResponse } from "next/server";
import { reconcileOutstandingPix, reconcilePix } from "@/lib/pix-reconciliation";
import { verifyPixWorkerRequest } from "@/lib/pix-worker-auth";

export const maxDuration = 90;

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorized = secret && request.headers.get("authorization") === `Bearer ${secret}`;
  const raw = await request.text();
  if (!authorized && !verifyPixWorkerRequest(process.env.SUPABASE_SERVICE_ROLE_KEY, request.headers, raw)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Requisição inválida" }, { status: 400 });
  }
  if (body && typeof body === "object" && !Array.isArray(body) && body.appointmentId === undefined) {
    await reconcileOutstandingPix();
    return NextResponse.json({ ok: true });
  }
  if (typeof body?.appointmentId !== "string" || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(body.appointmentId)) {
    return NextResponse.json({ error: "Agendamento inválido" }, { status: 400 });
  }
  return NextResponse.json({ payment: await reconcilePix(body.appointmentId) });
}
