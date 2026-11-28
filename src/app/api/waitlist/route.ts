import { NextResponse } from "next/server";
import { z } from "zod";
import { getAvailability } from "@/lib/availability";
import { getService } from "@/lib/booking";
import { bookingPath, matchesWaitlistPeriod } from "@/lib/booking-links";
import { addDays, isValidPhone, normalizePhone, todayKey } from "@/lib/format";
import { db } from "@/lib/supabase/admin";

const requestSchema = z.object({
  serviceId: z.string().uuid(),
  phone: z.string().max(25).refine(isValidPhone),
  period: z.enum(["any", "morning", "afternoon", "evening"]),
  consent: z.literal(true),
});

export async function POST(request: Request) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Confira o WhatsApp e autorize o envio do aviso." }, { status: 400 });
  const { serviceId, phone, period } = parsed.data;
  const service = await getService(serviceId);
  if (!service?.active) return NextResponse.json({ error: "Serviço indisponível." }, { status: 404 });

  const today = todayKey();
  const days = await getAvailability(today, addDays(today, 6), service.duration_min);
  const openDay = Object.keys(days).find((day) => days[day].some((time) => matchesWaitlistPeriod(time, period)));
  if (openDay) return NextResponse.json({ bookingUrl: bookingPath(serviceId, openDay) });

  const supabase = db();
  const identity = { service_id: serviceId, phone: normalizePhone(phone), period };
  const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { error: cleanupError } = await supabase.from("waitlist_entries").delete()
    .match(identity).lt("created_at", cutoff);
  if (cleanupError) return NextResponse.json({ error: "Não foi possível entrar na lista agora." }, { status: 503 });
  const { error } = await supabase.from("waitlist_entries")
    .upsert(identity, { onConflict: "service_id,phone,period", ignoreDuplicates: true });
  if (error) return NextResponse.json({ error: "Não foi possível entrar na lista agora." }, { status: 503 });
  const { data: entry, error: readError } = await supabase.from("waitlist_entries")
    .select("notified_at").match(identity).single();
  if (readError) return NextResponse.json({ error: "Não foi possível consultar sua inscrição agora." }, { status: 503 });
  return NextResponse.json({ ok: true, notified: Boolean(entry.notified_at) });
}
