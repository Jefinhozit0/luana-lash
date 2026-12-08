"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "../../actions";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { lashMapSchema, zoneLabels } from "./lash-map";

export async function saveLashMap(customerId: string, _state: ActionResult, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  if (!z.uuid().safeParse(customerId).success) return { error: "Cliente inválida." };

  const fields = (eye: string) => zoneLabels.map((_, index) => form.get(`${eye}-${index}`));
  const parsed = lashMapSchema.safeParse({
    right: fields("right"),
    left: fields("left"),
    effect: form.get("effect"),
    curl: form.get("curl"),
    thickness: form.get("thickness"),
  });
  if (!parsed.success) return { error: "Confira os comprimentos em milímetros e tente novamente." };

  const { error } = await db()
    .from("customer_lash_maps")
    .upsert({ customer_id: customerId, mapping: parsed.data }, { onConflict: "customer_id" });
  if (error) return { error: "Não foi possível salvar o mapa. Tente novamente." };

  revalidatePath(`/admin/clientes/${customerId}`);
  return { ok: true };
}
