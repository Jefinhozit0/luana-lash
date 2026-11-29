import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/data";
import { addDays, localToDate, todayKey } from "@/lib/format";
import { maintenanceMessage, reminderMessage } from "@/lib/notify";
import { sendWhatsApp } from "@/lib/whatsapp";
import { reconcileOutstandingPix } from "@/lib/pix-reconciliation";
import type { Appointment, Customer } from "@/lib/types";

/**
 * Roda 1x por dia (vercel.json):
 *  1. expira Pix não pagos
 *  2. marca atendimentos passados como concluídos
 *  3. lembrete de véspera para os horários de amanhã
 *  4. lembrete de manutenção (X dias após o último atendimento, se ela não tiver nada marcado)
 */
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const supabase = db();
  const settings = await getSettings();
  await supabase.rpc("expire_pending_payments");
  await reconcileOutstandingPix().catch(() => console.error("[pix] Falha na conciliação diária."));

  await supabase
    .from("appointments")
    .update({ status: "completed" })
    .eq("status", "confirmed")
    .lt("ends_at", new Date().toISOString());

  // Lembretes de véspera
  const tomorrow = addDays(todayKey(), 1);
  const { data: upcoming } = await supabase
    .from("appointments")
    .select("*, customers(*)")
    .eq("status", "confirmed")
    .is("reminder_sent_at", null)
    .gte("starts_at", new Date().toISOString())
    .lt("starts_at", localToDate(addDays(tomorrow, 1), "00:00").toISOString());

  let reminders = 0;
  for (const a of (upcoming ?? []) as (Appointment & { customers: Customer })[]) {
    if (await sendWhatsApp(a.customers.phone, reminderMessage(a, a.customers, settings.address))) {
      await supabase.from("appointments").update({ reminder_sent_at: new Date().toISOString() }).eq("id", a.id);
      reminders++;
    }
  }

  // Lembretes de manutenção
  const { data: done } = await supabase
    .from("appointments")
    .select("*, customers(*), services(maintenance_days)")
    .eq("status", "completed")
    .is("maintenance_reminder_sent_at", null)
    .gte("starts_at", new Date(Date.now() - 90 * 86_400_000).toISOString());

  let maintenance = 0;
  const notified = new Set<string>();
  for (const a of (done ?? []) as (Appointment & { customers: Customer; services: { maintenance_days: number | null } | null })[]) {
    const days = a.services?.maintenance_days;
    if (!days || notified.has(a.customer_id)) continue;
    // Avisa 3 dias antes do prazo ideal
    if (Date.parse(a.starts_at) + (days - 3) * 86_400_000 > Date.now()) continue;

    const { count } = await supabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", a.customer_id)
      .or(`status.in.(pending_payment,confirmed),and(status.eq.completed,starts_at.gt.${a.starts_at})`);

    // Se já tem horário futuro ou um atendimento mais recente, não precisa lembrar deste
    const sent = count ? false : await sendWhatsApp(a.customers.phone, maintenanceMessage(a.customers));
    if (count || sent) {
      await supabase.from("appointments").update({ maintenance_reminder_sent_at: new Date().toISOString() }).eq("id", a.id);
    }
    if (sent) {
      notified.add(a.customer_id);
      maintenance++;
    }
  }

  return NextResponse.json({ reminders, maintenance });
}
