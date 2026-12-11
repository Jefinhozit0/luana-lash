"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { CACHE_TAG } from "@/lib/data";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { BookingError, cancelAppointment, confirmPayment, getService, rescheduleAppointment, upsertCustomer } from "@/lib/booking";
import { isValidPhone, localToDate, normalizePhone, parseMoney } from "@/lib/format";
import { notifyConfirmed } from "@/lib/notify";
import type { Appointment, AppointmentStatus } from "@/lib/types";

export type ActionResult = { error?: string; ok?: boolean };

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => Number(f.get(k) ?? 0);
const time = (f: FormData, k: string) => str(f, k) || null;

function fail(e: unknown): ActionResult {
  if (e instanceof BookingError) return { error: e.message };
  console.error(e);
  return { error: "Algo deu errado. Tente novamente." };
}

// ---------------------------------------------------------------- Agenda

export async function setAppointmentStatus(id: string, status: AppointmentStatus): Promise<ActionResult> {
  await requireAdmin();
  try {
    if (status === "cancelled") await cancelAppointment(id, "Cancelado pela profissional", false);
    else await db().from("appointments").update({ status }).eq("id", id);
    revalidatePath("/admin", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function markDepositPaid(id: string): Promise<ActionResult> {
  await requireAdmin();
  await confirmPayment(id);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function adminReschedule(id: string, date: string, time: string): Promise<ActionResult> {
  await requireAdmin();
  try {
    await rescheduleAppointment(id, date, time);
    revalidatePath("/admin", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Encaixe/agendamento manual: aceita qualquer horário (até fora do expediente), mas nunca sobreposto. */
export async function adminCreateAppointment(_: ActionResult, f: FormData): Promise<ActionResult> {
  await requireAdmin();
  try {
    if (!isValidPhone(str(f, "phone"))) return { error: "WhatsApp inválido." };
    const service = await getService(str(f, "service_id"));
    if (!service) return { error: "Escolha o serviço." };
    const customer = await upsertCustomer({ name: str(f, "name"), phone: str(f, "phone"), email: str(f, "email") || null });
    const startsAt = localToDate(str(f, "date"), str(f, "time"));
    const priceRaw = str(f, "price");
    const { data, error } = await db()
      .from("appointments")
      .insert({
        customer_id: customer.id,
        service_id: service.id,
        service_name: service.name,
        price_cents: priceRaw ? parseMoney(priceRaw) : service.price_cents,
        duration_min: service.duration_min,
        starts_at: startsAt.toISOString(),
        ends_at: new Date(startsAt.getTime() + service.duration_min * 60_000).toISOString(),
        status: "confirmed",
        notes: str(f, "notes") || null,
        source: "admin",
      })
      .select()
      .single();
    if (error) {
      if (error.code === "23P01") return { error: "Já existe um atendimento nesse horário." };
      throw error;
    }
    await notifyConfirmed(data as Appointment, customer, { whatsapp: f.get("notify") === "on" });
    revalidatePath("/admin", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ---------------------------------------------------------------- Serviços

export async function saveService(_: ActionResult, f: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = str(f, "id");
  const row = {
    name: str(f, "name"),
    description: str(f, "description") || null,
    category: str(f, "category") || "Extensão",
    duration_min: num(f, "duration_min"),
    price_cents: parseMoney(str(f, "price")),
    maintenance_days: str(f, "maintenance_days") ? num(f, "maintenance_days") : null,
    sort_order: num(f, "sort_order"),
    active: f.get("active") === "on",
  };
  if (!row.name || row.duration_min <= 0) return { error: "Preencha nome e duração." };
  const { error } = id
    ? await db().from("services").update(row).eq("id", id)
    : await db().from("services").insert(row);
  if (error) return fail(error);
  revalidateTag(CACHE_TAG);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteService(id: string): Promise<ActionResult> {
  await requireAdmin();
  // Serviços com histórico são apenas desativados (preserva relatórios)
  const { count } = await db().from("appointments").select("id", { count: "exact", head: true }).eq("service_id", id);
  if (count) await db().from("services").update({ active: false }).eq("id", id);
  else await db().from("services").delete().eq("id", id);
  revalidateTag(CACHE_TAG);
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------- Horários e bloqueios

export async function saveBusinessHours(_: ActionResult, f: FormData): Promise<ActionResult> {
  await requireAdmin();
  const rows = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
    weekday: d,
    is_open: f.get(`open_${d}`) === "on",
    open_time: time(f, `start_${d}`),
    close_time: time(f, `end_${d}`),
    break_start: time(f, `break_start_${d}`),
    break_end: time(f, `break_end_${d}`),
  }));
  const bad = rows.find((r) => r.is_open && (!r.open_time || !r.close_time || r.open_time >= r.close_time));
  if (bad) return { error: "Confira os horários de abertura e fechamento." };
  const { error } = await db().from("business_hours").upsert(rows);
  if (error) return fail(error);
  revalidateTag(CACHE_TAG);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addTimeOff(_: ActionResult, f: FormData): Promise<ActionResult> {
  await requireAdmin();
  const allDay = f.get("all_day") === "on";
  const startDate = str(f, "start_date");
  const endDate = str(f, "end_date") || startDate;
  const starts = localToDate(startDate, allDay ? "00:00" : str(f, "start_time") || "00:00");
  const ends = allDay
    ? new Date(localToDate(endDate, "00:00").getTime() + 86_400_000)
    : localToDate(endDate, str(f, "end_time") || "23:59");
  if (!(ends > starts)) return { error: "O fim precisa ser depois do início." };
  const { error } = await db()
    .from("time_off")
    .insert({ starts_at: starts.toISOString(), ends_at: ends.toISOString(), reason: str(f, "reason") || null });
  if (error) return fail(error);
  revalidatePath("/admin/horarios");
  return { ok: true };
}

export async function deleteTimeOff(id: string): Promise<ActionResult> {
  await requireAdmin();
  await db().from("time_off").delete().eq("id", id);
  revalidatePath("/admin/horarios");
  return { ok: true };
}

// ---------------------------------------------------------------- Clientes

export async function saveCustomer(_: ActionResult, f: FormData): Promise<ActionResult> {
  await requireAdmin();
  if (!isValidPhone(str(f, "phone"))) return { error: "WhatsApp inválido." };
  const { error } = await db()
    .from("customers")
    .update({
      name: str(f, "name"),
      phone: normalizePhone(str(f, "phone")),
      email: str(f, "email").toLowerCase() || null,
      notes: str(f, "notes") || null,
    })
    .eq("id", str(f, "id"));
  if (error) return error.code === "23505" ? { error: "Já existe cliente com esse WhatsApp." } : fail(error);
  revalidatePath("/admin/clientes", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------- Configurações

export async function saveSettings(_: ActionResult, f: FormData): Promise<ActionResult> {
  await requireAdmin();
  const depositType = str(f, "deposit_type") as "none" | "percent" | "fixed";
  const { error } = await db()
    .from("settings")
    .update({
      business_name: str(f, "business_name"),
      whatsapp: str(f, "whatsapp") ? normalizePhone(str(f, "whatsapp")) : "",
      address: str(f, "address"),
      instagram: str(f, "instagram"),
      pix_key: str(f, "pix_key"),
      slot_interval_min: num(f, "slot_interval_min") || 30,
      buffer_min: num(f, "buffer_min"),
      min_advance_hours: num(f, "min_advance_hours"),
      max_advance_days: num(f, "max_advance_days") || 60,
      deposit_type: depositType,
      deposit_value: depositType === "fixed" ? parseMoney(str(f, "deposit_value")) : num(f, "deposit_value"),
      payment_timeout_min: num(f, "payment_timeout_min") || 30,
      cancel_min_hours: num(f, "cancel_min_hours"),
      policies: str(f, "policies"),
    })
    .eq("id", 1);
  if (error) return fail(error);
  revalidateTag(CACHE_TAG);
  revalidatePath("/", "layout");
  return { ok: true };
}
