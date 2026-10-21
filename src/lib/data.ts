import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "./supabase/admin";
import type { BusinessHours, Service, Settings } from "./types";

// Dados que mudam raramente ficam em cache no servidor (evita ~100ms de banco por consulta).
// O painel limpa o cache com revalidateTag(CACHE_TAG) sempre que algo é salvo.
export const CACHE_TAG = "catalogo";
const cached = <T,>(key: string, fn: () => Promise<T>) =>
  unstable_cache(fn, [key], { tags: [CACHE_TAG], revalidate: 3600 });

export const getSettings = cached("settings", async (): Promise<Settings> => {
  const { data, error } = await db().from("settings").select("*").eq("id", 1).single();
  if (error) throw error;
  return data as Settings;
});

const getAllServices = cached("services", async (): Promise<Service[]> => {
  const { data, error } = await db().from("services").select("*").order("sort_order").order("name");
  if (error) throw error;
  return data as Service[];
});

export async function getServices(onlyActive = true): Promise<Service[]> {
  const all = await getAllServices();
  return onlyActive ? all.filter((s) => s.active) : all;
}

export const getBusinessHours = cached("business_hours", async (): Promise<BusinessHours[]> => {
  const { data, error } = await db().from("business_hours").select("*").order("weekday");
  if (error) throw error;
  return data as BusinessHours[];
});
