import "server-only";
import { db } from "./supabase/admin";
import { getSettings } from "./data";
import { confirmationMessage, reminderMessage } from "./notify";
import { addDays, dateKey, localToDate } from "./format";
import type { AppointmentWithCustomer } from "./types";

export async function getAppointmentsBetween(fromIso: string, toIso: string, includeCancelled = true) {
  let q = db()
    .from("appointments")
    .select("*, customers(*)")
    .gte("starts_at", fromIso)
    .lt("starts_at", toIso)
    .order("starts_at");
  if (!includeCancelled) q = q.not("status", "in", "(cancelled)");
  const { data, error } = await q;
  if (error) throw error;
  return data as AppointmentWithCustomer[];
}

export function dashboardPeriod(now = new Date()) {
  const today = dateKey(now);
  const [year, month] = today.split("-").map(Number);
  const nextMonth = dateKey(new Date(Date.UTC(year, month, 1, 12)));
  return {
    now,
    today,
    monthStart: localToDate(`${today.slice(0, 7)}-01`, "00:00").toISOString(),
    monthEnd: localToDate(nextMonth, "00:00").toISOString(),
    tomorrow: localToDate(addDays(today, 1), "00:00"),
  };
}

export async function getDashboardAppointments(period: ReturnType<typeof dashboardPeriod>) {
  const month = await getAppointmentsBetween(period.monthStart, period.monthEnd);
  const throughToday = month.filter((a) => Date.parse(a.starts_at) < period.tomorrow.getTime());
  const today = throughToday.filter((a) => a.status !== "cancelled" && dateKey(a.starts_at) === period.today);
  return {
    today,
    activeToday: today.filter((a) => a.status !== "no_show"),
    scheduled: month.filter((a) =>
      (a.status === "confirmed" || a.status === "pending_payment") && Date.parse(a.starts_at) >= period.now.getTime(),
    ),
    revenue: throughToday.filter((a) => a.status === "completed" || a.status === "confirmed"),
    absences: throughToday.filter((a) => a.status === "no_show"),
  };
}

export function newDashboardCustomers(period: ReturnType<typeof dashboardPeriod>, countOnly = false) {
  return db().from("customers")
    .select("id, name, created_at", { count: "exact", head: countOnly })
    .gte("created_at", period.monthStart)
    .lt("created_at", period.monthEnd);
}

/** Anexa as mensagens prontas de WhatsApp usadas nos botões manuais. */
export async function withMessages(list: AppointmentWithCustomer[]) {
  const { address } = await getSettings();
  const expired = list.filter((a) => a.status === "cancelled" &&
    a.cancel_reason === "Pagamento do sinal não realizado no prazo" && a.payment_expires_at);
  const rebooked = new Set<string>();
  if (expired.length) {
    const customerIds = [...new Set(expired.map((a) => a.customer_id))];
    const earliestExpiry = expired.map((a) => a.payment_expires_at!).sort()[0];
    const { data, error } = await db().from("appointments")
      .select("customer_id, created_at").in("customer_id", customerIds)
      .in("status", ["confirmed", "completed"]).gt("created_at", earliestExpiry);
    if (error) throw error;
    for (const booking of expired) {
      if (data.some((a) => a.customer_id === booking.customer_id && Date.parse(a.created_at) > Date.parse(booking.payment_expires_at!))) {
        rebooked.add(booking.id);
      }
    }
  }
  return list.map((a) => ({
    a,
    messages: {
      confirmation: confirmationMessage(a, a.customers, address),
      reminder: reminderMessage(a, a.customers, address),
      depositExpired: expired.includes(a),
      rebooked: rebooked.has(a.id),
    },
  }));
}
