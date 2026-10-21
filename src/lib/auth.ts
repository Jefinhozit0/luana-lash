import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { redirect } from "next/navigation";
import { authClient } from "./supabase/server";
import { db } from "./supabase/admin";

export type SessionUser = { id: string; email: string; role: "client" | "admin"; full_name: string; phone: string };

// Perfil muda raramente: cache curto por usuária
const getProfile = (id: string) =>
  unstable_cache(
    async () => {
      const { data } = await db().from("profiles").select("role, full_name, phone").eq("id", id).maybeSingle();
      return data;
    },
    ["profile", id],
    { tags: [`profile:${id}`], revalidate: 300 },
  )();

/**
 * getClaims valida o token localmente (chaves assimétricas do Supabase), sem ir ao servidor de auth.
 * `cache` garante uma única verificação por requisição, mesmo chamada no cabeçalho e na página.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await authClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const profile = await getProfile(claims.sub);
  return {
    id: claims.sub,
    email: (claims.email as string | undefined) ?? "",
    role: profile?.role === "admin" ? "admin" : "client",
    full_name: profile?.full_name ?? "",
    phone: profile?.phone ?? "",
  };
});

export async function requireUser(next = "/minha-conta"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser("/admin");
  if (user.role !== "admin") redirect("/minha-conta");
  return user;
}
