"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/data";
import { BookingError, canClientChange, cancelAppointment, rescheduleAppointment } from "@/lib/booking";
import type { Appointment } from "@/lib/types";

// O token secreto do link (enviado à cliente) autoriza a alteração — funciona com ou sem login.
async function loadByToken(id: string, token: string) {
  const { data } = await db().from("appointments").select("*").eq("id", id).maybeSingle();
  if (!data || data.manage_token !== token) throw new BookingError("Agendamento não encontrado.");
  const settings = await getSettings();
  if (!canClientChange(data as Appointment, settings.cancel_min_hours)) {
    throw new BookingError(
      `Alterações online só até ${settings.cancel_min_hours}h antes do horário. Fale com a Luana pelo WhatsApp.`,
    );
  }
  return data as Appointment;
}

export async function cancelByToken(id: string, token: string): Promise<{ error?: string }> {
  try {
    await loadByToken(id, token);
    if (!(await cancelAppointment(id, "Cancelado pela cliente", true))) {
      throw new BookingError("O agendamento foi alterado. Atualize a página e tente novamente.");
    }
    revalidatePath(`/agendamento/${id}`);
    revalidatePath("/minha-conta");
    return {};
  } catch (e) {
    return { error: e instanceof BookingError ? e.message : "Erro ao cancelar." };
  }
}

export async function rescheduleByToken(id: string, token: string, date: string, time: string): Promise<{ error?: string }> {
  try {
    await loadByToken(id, token);
    await rescheduleAppointment(id, date, time, true);
    revalidatePath(`/agendamento/${id}`);
    revalidatePath("/minha-conta");
    return {};
  } catch (e) {
    return { error: e instanceof BookingError ? e.message : "Erro ao remarcar." };
  }
}
