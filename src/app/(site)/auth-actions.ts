"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authClient } from "@/lib/supabase/server";
import { db } from "@/lib/supabase/admin";
import { isValidPhone, normalizePhone } from "@/lib/format";
import { siteUrl } from "@/lib/site";

export type FormState = { error?: string; message?: string };

async function origin() {
  const h = await headers();
  return siteUrl() || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

function safeNext(next: FormDataEntryValue | null) {
  const n = String(next ?? "");
  return n.startsWith("/") && !n.startsWith("//") ? n : "";
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await authClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email")).trim(),
    password: String(form.get("password")),
  });
  if (error) {
    return { error: error.message.includes("confirm") ? "Confirme seu e-mail antes de entrar." : "E-mail ou senha incorretos." };
  }
  const { data: profile } = await db().from("profiles").select("role").eq("id", data.user.id).single();
  redirect(safeNext(form.get("next")) || (profile?.role === "admin" ? "/admin" : "/minha-conta"));
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("name")).trim();
  const phone = String(form.get("phone"));
  const password = String(form.get("password"));
  if (name.length < 3) return { error: "Informe seu nome completo." };
  if (!isValidPhone(phone)) return { error: "WhatsApp inválido." };
  if (password.length < 6) return { error: "A senha precisa ter pelo menos 6 caracteres." };

  const supabase = await authClient();
  const { data, error } = await supabase.auth.signUp({
    email: String(form.get("email")).trim(),
    password,
    options: {
      data: { full_name: name, phone: normalizePhone(phone) },
      emailRedirectTo: `${await origin()}/auth/callback?next=/minha-conta`,
    },
  });
  if (error) return { error: error.message.includes("registered") ? "Este e-mail já tem conta. Faça login." : error.message };
  if (data.session) redirect("/minha-conta");
  return { message: "Conta criada! Enviamos um link de confirmação para o seu e-mail." };
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await authClient();
  await supabase.auth.resetPasswordForEmail(String(form.get("email")).trim(), {
    redirectTo: `${await origin()}/auth/callback?next=/nova-senha`,
  });
  return { message: "Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha." };
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password"));
  if (password.length < 6) return { error: "A senha precisa ter pelo menos 6 caracteres." };
  const supabase = await authClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Link expirado. Peça um novo." };
  redirect("/minha-conta");
}

export async function signOut() {
  const supabase = await authClient();
  await supabase.auth.signOut();
  redirect("/");
}
