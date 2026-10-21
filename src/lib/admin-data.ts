import "server-only";
import { db } from "./supabase/admin";
import { getSettings } from "./data";
import { confirmationMessage, reminderMessage } from "./notify";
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

/** Anexa as mensagens prontas de WhatsApp usadas nos botões manuais. */
export async function withMessages(list: AppointmentWithCustomer[]) {
  const { address } = await getSettings();
  return list.map((a) => ({
    a,
    messages: {
      confirmation: confirmationMessage(a, a.customers, address),
      reminder: reminderMessage(a, a.customers, address),
    },
  }));
}
