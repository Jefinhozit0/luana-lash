"use server";

import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { isPushEndpoint, pushPublicKey } from "@/lib/push";
import { db } from "@/lib/supabase/admin";

const endpointSchema = z.string().max(2048).refine(isPushEndpoint);
const subscriptionSchema = z.object({
  endpoint: endpointSchema,
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{87}$/),
    auth: z.string().regex(/^[\w-]{22}$/),
  }),
});

export async function hasPushSubscription(endpoint: string) {
  const user = await getSessionUser();
  if (!user || !endpointSchema.safeParse(endpoint).success) return false;
  const { data, error } = await db().from("push_subscriptions")
    .select("endpoint").eq("endpoint", endpoint).eq("user_id", user.id).maybeSingle();
  if (error) throw new Error("Falha ao consultar dispositivo");
  return Boolean(data);
}

export async function subscribeToPush(input: unknown) {
  const user = await getSessionUser();
  if (!user || !pushPublicKey()) throw new Error("Notificações indisponíveis");
  const { endpoint, keys } = subscriptionSchema.parse(input);
  const { error } = await db().from("push_subscriptions")
    .upsert({ endpoint, user_id: user.id, ...keys }, { onConflict: "endpoint" });
  if (error) throw new Error("Falha ao salvar dispositivo");
}

export async function removePushSubscription(endpoint: string) {
  const user = await getSessionUser();
  if (!user) throw new Error("Sessão indisponível");
  const { error } = await db().from("push_subscriptions").delete()
    .eq("endpoint", endpointSchema.parse(endpoint)).eq("user_id", user.id);
  if (error) throw new Error("Falha ao remover dispositivo");
}
