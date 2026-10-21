import { NextResponse, type NextRequest } from "next/server";
import { getAvailability } from "@/lib/availability";
import { getService } from "@/lib/booking";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const from = p.get("from") ?? "";
  const to = p.get("to") ?? "";
  if (!DATE.test(from) || !DATE.test(to)) return NextResponse.json({ error: "Datas inválidas" }, { status: 400 });

  const service = await getService(p.get("serviceId") ?? "");
  if (!service) return NextResponse.json({ error: "Serviço não encontrado" }, { status: 404 });

  // Na remarcação, `ignore` libera o horário atual do próprio agendamento
  const days = await getAvailability(from, to, service.duration_min, p.get("ignore") ?? undefined);
  return NextResponse.json({ days });
}
