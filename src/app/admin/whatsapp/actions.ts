"use server";

import { randomUUID } from "node:crypto";
import type { FormState } from "@/app/(site)/auth-actions";
import { requireAdmin } from "@/lib/auth";
import { normalizePhone } from "@/lib/format";
import { db } from "@/lib/supabase/admin";

export async function requestPhonePairing(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  if (!/^55[1-9]\d{9,10}$/.test(phone)) {
    return { error: "Informe um número brasileiro com DDD." };
  }
  const { error } = await db().storage.from("whatsapp-pairing").upload(
    "request.json",
    JSON.stringify({ id: randomUUID(), phone, expiresAt: Date.now() + 30_000 }),
    { upsert: true, contentType: "application/json", cacheControl: "0" },
  );
  if (error) return { error: "Não foi possível solicitar o código. Tente novamente." };
  return { message: "Código solicitado. Aguarde alguns segundos." };
}
