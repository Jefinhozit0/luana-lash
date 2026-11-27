"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authClient } from "@/lib/supabase/server";
import { db } from "@/lib/supabase/admin";
import { isValidPhone, normalizePhone } from "@/lib/format";
import { siteUrl } from "@/lib/site";
import type { AuthError } from "@supabase/supabase-js";

export type FormState = { error?: string; message?: string };

async function origin() {
  const h = await headers();
  return siteUrl() || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

function safeNext(next: FormDataEntryValue | null) {
  const n = String(next ?? "");
  return n.startsWith("/") && !n.startsWith("//") ? n : "";
}

function confirmationError(error: AuthError) {
  if (error.status === 429 || error.code === "over_email_send_rate_limit") {
    return "Limite de tentativas atingido. Aguarde um pouco e tente novamente.";
  }
  return "Não foi possível solicitar o link de confirmação agora. Tente novamente mais tarde.";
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

  const email = String(form.get("email") ?? "").trim();
  if (!email) return { error: "Informe seu e-mail." };
  const supabase = await authClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: name, phone: normalizePhone(phone) },
      emailRedirectTo: `${await origin()}/auth/callback?next=/minha-conta`,
    },
  });
  if (error) {
    if (error.code === "email_address_invalid" || error.code === "validation_failed") {
      return { error: "Confira o e-mail e os demais dados do cadastro." };
    }
    if (error.code === "weak_password") return { error: "Escolha uma senha mais forte." };
    if (error.code === "user_already_exists" || error.code === "email_exists") {
      return { error: "Já existe um cadastro com este e-mail. Entre ou solicite um novo link de confirmação." };
    }
    return { error: confirmationError(error) };
  }
  if (data.session) redirect("/minha-conta");
  return { message: "Se o cadastro estiver aguardando confirmação, procure o link na caixa de entrada ou no spam e abra-o neste mesmo navegador. Se ele não chegar, solicite um novo link abaixo." };
}

export async function resendConfirmation(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim();
  if (!email) return { error: "Informe seu e-mail." };

  const supabase = await authClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${await origin()}/auth/callback?next=/minha-conta` },
  });

  if (error) return { error: confirmationError(error) };
  return { message: "Se houver um cadastro aguardando confirmação, procure o novo link na caixa de entrada ou no spam. Abra-o neste mesmo navegador." };
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await authClient();
  const { error } = await supabase.auth.resetPasswordForEmail(String(form.get("email")).trim(), {
    redirectTo: `${await origin()}/auth/callback?next=/nova-senha`,
  });
  if (error) {
    return { error: "Não foi possível solicitar a recuperação de senha. Aguarde um pouco e tente novamente." };
  }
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
