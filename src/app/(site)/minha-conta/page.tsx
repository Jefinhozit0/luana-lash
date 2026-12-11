import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/data";
import { canClientChange } from "@/lib/booking";
import { fmtDateLong, fmtDateShort, fmtMoney, timeKey } from "@/lib/format";
import { STATUS_LABEL, type Appointment } from "@/lib/types";
import { signOut } from "../auth-actions";
import PageHeader from "@/components/PageHeader";
import PushNotifications from "@/components/PushNotifications";
import { pushPublicKey } from "@/lib/push";
import { Sparkle } from "@/components/Decor";

export const metadata = { title: "Minha conta · Luana Ribeiro" };

export default async function MyAccountPage() {
  const user = await requireUser();
  const supabase = db();

  // Vincula agendamentos feitos sem login com o mesmo e-mail (o e-mail da conta é confirmado)
  await supabase.from("customers").update({ user_id: user.id }).is("user_id", null).eq("email", user.email.toLowerCase());

  const { data: customers } = await supabase.from("customers").select("id").eq("user_id", user.id);
  const ids = (customers ?? []).map((c) => c.id);
  const [{ data: appts }, settings] = await Promise.all([
    ids.length
      ? supabase.from("appointments").select("*").in("customer_id", ids).order("starts_at", { ascending: false })
      : Promise.resolve({ data: [] as Appointment[] }),
    getSettings(),
  ]);

  const all = (appts ?? []) as Appointment[];
  const now = Date.now();
  const upcoming = all
    .filter((a) => ["pending_payment", "confirmed"].includes(a.status) && Date.parse(a.ends_at) > now)
    .reverse();
  const history = all.filter((a) => !upcoming.includes(a));
  const lastDone = history.find((a) => a.status === "completed");

  return (
    <div className="relative">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] overflow-hidden" aria-hidden>
        <div className="pulse-glow absolute -top-40 right-0 h-[460px] w-[460px] rounded-full bg-lilac-deep/20 orb" />
      </div>
    <div className="relative mx-auto max-w-4xl px-4 py-12 md:py-16">
      <PageHeader
        eyebrow="Minha conta"
        title={`Olá, ${(user.full_name || user.email).split(" ")[0]}`}
        subtitle={user.email}
        actions={
          <>
            <Link href="/agendar" className="btn btn-primary btn-sm">Novo agendamento</Link>
            <form action={signOut}><button className="btn btn-ghost btn-sm">Sair</button></form>
          </>
        }
      />

      <PushNotifications publicKey={pushPublicKey()} />

      {lastDone && upcoming.length === 0 && (
        <div className="card card-glow rise relative mb-10 overflow-hidden p-6" style={{ "--d": "250ms" } as React.CSSProperties}>
          <Sparkle size={90} className="twinkle absolute -top-6 -right-6 text-lilac/10" />
          <p className="font-serif text-2xl"><span className="text-lilac-metal shimmer">Hora da manutenção?</span> 💜</p>
          <p className="mt-1 text-sm text-muted">
            Seu último atendimento foi em {fmtDateShort(lastDone.starts_at)} ({lastDone.service_name}).
            A manutenção é recomendada a cada 15 a 21 dias.
          </p>
          <Link href="/agendar" className="btn btn-primary btn-sm mt-4">Agendar manutenção</Link>
        </div>
      )}

      <section className="mb-12">
        <h2 className="mb-4 font-serif text-2xl"><span className="text-metal">Próximos horários</span></h2>
        {upcoming.length === 0 && (
          <div className="card rise flex flex-col items-center p-10 text-center">
            <Sparkle size={26} className="twinkle text-lilac" />
            <p className="mt-3 font-serif text-xl">Nenhum horário marcado</p>
            <Link href="/agendar" className="mt-3 text-sm text-lilac hover:underline">Agendar agora →</Link>
          </div>
        )}
        <div className="stagger space-y-3">
          {upcoming.map((a) => (
            <div key={a.id} className="card spot flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="flex items-center gap-5">
                <div className="flex min-w-[68px] flex-col items-center rounded-xl border border-lilac/30 bg-gradient-to-b from-lilac/15 to-transparent px-3 py-2">
                  <span className="text-[0.6rem] tracking-widest text-muted uppercase">
                    {new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", month: "short" }).format(new Date(a.starts_at)).replace(".", "")}
                  </span>
                  <span className="font-serif text-3xl leading-none text-lilac-metal">
                    {new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit" }).format(new Date(a.starts_at))}
                  </span>
                  <span className="mt-1 text-xs text-silver">{timeKey(a.starts_at)}</span>
                </div>
                <div>
                  <p className="font-serif text-xl">{a.service_name}</p>
                  <p className="text-sm capitalize text-muted">{fmtDateLong(a.starts_at)}</p>
                  <span className={`badge mt-2 ${a.status === "confirmed" ? "text-ok" : "text-warn"}`}>{STATUS_LABEL[a.status]}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/agendamento/${a.id}?t=${a.manage_token}`} className="btn btn-ghost btn-sm">
                  {a.status === "pending_payment" ? "Pagar sinal" : "Detalhes"}
                </Link>
                {canClientChange(a, settings.cancel_min_hours) && (
                  <Link href={`/agendamento/${a.id}/remarcar?t=${a.manage_token}`} className="btn btn-ghost btn-sm">Remarcar</Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 font-serif text-2xl"><span className="text-metal">Histórico</span></h2>
        {history.length === 0 && <p className="text-sm text-muted">Seu histórico aparecerá aqui.</p>}
        <div className={`card stagger divide-y divide-line/70 overflow-hidden ${history.length ? "" : "hidden"}`}>
          {history.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm transition hover:bg-lilac/[0.04]">
              <span>{fmtDateShort(a.starts_at)} · {a.service_name}</span>
              <span className="flex items-center gap-3">
                <span className="text-muted">{fmtMoney(a.price_cents)}</span>
                <span className="badge text-muted">{STATUS_LABEL[a.status]}</span>
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
    </div>
  );
}
