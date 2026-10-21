import { NextResponse } from "next/server";
import { z } from "zod";
import { BookingError, createOnlineBooking } from "@/lib/booking";
import { getSessionUser } from "@/lib/auth";
import { isValidPhone } from "@/lib/format";

const schema = z.object({
  serviceId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  name: z.string().trim().min(3, "Informe seu nome completo").max(120),
  phone: z.string().refine(isValidPhone, "WhatsApp inválido"),
  email: z.string().trim().email("E-mail inválido"),
  notes: z.string().max(500).optional(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, { status: 400 });
  }
  try {
    const user = await getSessionUser();
    const appt = await createOnlineBooking({ ...parsed.data, userId: user?.id });
    return NextResponse.json({ id: appt.id, token: appt.manage_token });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 409 });
    console.error(e);
    return NextResponse.json({ error: "Erro inesperado. Tente novamente." }, { status: 500 });
  }
}
