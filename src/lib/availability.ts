import "server-only";
import { db } from "./supabase/admin";
import { getBusinessHours, getSettings } from "./data";
import { addDays, localToDate, minutesToTime, todayKey, toMinutes, weekdayOf } from "./format";

type Range = { start: number; end: number }; // epoch ms

/**
 * Horários livres para um serviço de `durationMin` minutos entre `from` e `to` (datas "YYYY-MM-DD", inclusive).
 * `ignoreAppointmentId` permite remarcar sem conflitar com o próprio horário.
 */
export async function getAvailability(
  from: string,
  to: string,
  durationMin: number,
  ignoreAppointmentId?: string,
): Promise<Record<string, string[]>> {
  const supabase = db();
  // Limpeza dos Pix vencidos roda em paralelo; a consulta abaixo já ignora os vencidos.
  const cleanup = supabase.rpc("expire_pending_payments");
  const [settings, hours] = await Promise.all([getSettings(), getBusinessHours()]);

  // Respeita a antecedência máxima
  const today = todayKey();
  const lastDay = addDays(today, settings.max_advance_days);
  if (from < today) from = today;
  if (to > lastDay) to = lastDay;
  if (from > to) return {};

  const rangeStart = localToDate(from, "00:00").toISOString();
  const rangeEnd = localToDate(addDays(to, 1), "00:00").toISOString();

  const nowIso = new Date().toISOString();
  const [{ data: appts }, { data: offs }] = await Promise.all([
    supabase
      .from("appointments")
      .select("id, starts_at, ends_at")
      .or(`status.eq.confirmed,and(status.eq.pending_payment,or(payment_expires_at.is.null,payment_expires_at.gt.${nowIso}))`)
      .lt("starts_at", rangeEnd)
      .gt("ends_at", rangeStart),
    supabase.from("time_off").select("starts_at, ends_at").lt("starts_at", rangeEnd).gt("ends_at", rangeStart),
    cleanup,
  ]);

  const buffer = settings.buffer_min * 60_000;
  const busy: Range[] = [
    ...(appts ?? [])
      .filter((a) => a.id !== ignoreAppointmentId)
      .map((a) => ({ start: Date.parse(a.starts_at) - buffer, end: Date.parse(a.ends_at) + buffer })),
    ...(offs ?? []).map((o) => ({ start: Date.parse(o.starts_at), end: Date.parse(o.ends_at) })),
  ];

  const earliest = Date.now() + settings.min_advance_hours * 3_600_000;
  const result: Record<string, string[]> = {};

  for (let day = from; day <= to; day = addDays(day, 1)) {
    const bh = hours.find((h) => h.weekday === weekdayOf(day));
    if (!bh?.is_open || !bh.open_time || !bh.close_time) continue;

    const open = toMinutes(bh.open_time);
    const close = toMinutes(bh.close_time);
    const breakStart = bh.break_start ? toMinutes(bh.break_start) : null;
    const breakEnd = bh.break_end ? toMinutes(bh.break_end) : null;

    const slots: string[] = [];
    for (let m = open; m + durationMin <= close; m += settings.slot_interval_min) {
      if (breakStart !== null && breakEnd !== null && m < breakEnd && m + durationMin > breakStart) continue;
      const start = localToDate(day, minutesToTime(m)).getTime();
      const end = start + durationMin * 60_000;
      if (start < earliest) continue;
      if (busy.some((b) => start < b.end && end > b.start)) continue;
      slots.push(minutesToTime(m));
    }
    if (slots.length) result[day] = slots;
  }
  return result;
}

export async function isSlotAvailable(date: string, time: string, durationMin: number, ignoreId?: string) {
  const av = await getAvailability(date, date, durationMin, ignoreId);
  return (av[date] ?? []).includes(time);
}
