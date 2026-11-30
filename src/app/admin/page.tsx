import Link from "next/link";
import AppointmentCard from "@/components/AppointmentCard";
import PageHeader from "@/components/PageHeader";
import { Sparkle } from "@/components/Decor";
import { getAppointmentsBetween, withMessages } from "@/lib/admin-data";
import { db } from "@/lib/supabase/admin";
import { addDays, dateKey, fmtDateLong, fmtDateShort, fmtMoney, localToDate, todayKey } from "@/lib/format";
import { mercadoPagoEnabled } from "@/lib/payments";
import { whatsappEnabled } from "@/lib/whatsapp";
import type { AppointmentWithCustomer } from "@/lib/types";

function Stat({ label, value, hint, accent }: { label: string; value: string | number; hint?: string; accent?: boolean }) {
  return (
    <div className={`card spot relative overflow-hidden p-5 ${accent ? "card-glow" : ""}`}>
      <Sparkle size={60} className="absolute -top-4 -right-4 text-lilac/[0.06]" />
      <p className="text-[0.68rem] tracking-[0.2em] text-muted uppercase">{label}</p>
      <p className={`mt-3 font-serif text-3xl md:text-4xl ${accent ? "text-lilac-metal" : "text-metal"}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default async function AdminHome() {
  const today = todayKey();
  const monthStart = `${today.slice(0, 7)}-01`;
  const [year, monthNumber] = monthStart.split("-").map(Number);
  const nextMonth = dateKey(new Date(Date.UTC(year, monthNumber, 1, 12)));
  const monthStartIso = localToDate(monthStart, "00:00").toISOString();
  const tomorrowIso = localToDate(addDays(today, 1), "00:00").toISOString();
  const supabase = db();
  await supabase.rpc("expire_pending_payments");

  const [month, { data: pending }, { count: newCustomers }] = await Promise.all([
    getAppointmentsBetween(monthStartIso, localToDate(nextMonth, "00:00").toISOString()),
    supabase.from("appointments").select("*, customers(*)").eq("status", "pending_payment").order("starts_at"),
    supabase.from("customers").select("id", { count: "exact", head: true }).gte("created_at", monthStartIso),
  ]);

  const monthToDate = month.filter((a) => Date.parse(a.starts_at) < Date.parse(tomorrowIso));
  const todays = monthToDate.filter((a) => a.status !== "cancelled" && dateKey(a.starts_at) === today);
  const now = Date.now();
  const scheduledMonth = month.filter((a) =>
    (a.status === "confirmed" || a.status === "pending_payment") && Date.parse(a.starts_at) >= now,
  );
  const done = monthToDate.filter((a) => a.status === "completed" || a.status === "confirmed");
  const revenue = done.reduce((s, a) => s + a.price_cents, 0);
  const noShows = monthToDate.filter((a) => a.status === "no_show").length;
  const activeToday = todays.filter((a) => a.status !== "no_show");
  const [pendingItems, todayItems] = await Promise.all([
    withMessages((pending ?? []) as AppointmentWithCustomer[]),
    withMessages(todays),
  ]);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow={`${greeting()}, Luana`}
        title={fmtDateLong(new Date())}
        actions={
          <>
            <Link href="/admin/agenda" className="btn btn-ghost btn-sm">Abrir agenda</Link>
            <Link href="/admin/agenda?novo=1" className="btn btn-primary btn-sm">+ Encaixe</Link>
          </>
        }
      />

      {(!mercadoPagoEnabled() || !whatsappEnabled()) && (
        <div className="rise mb-6 flex gap-3 rounded-2xl border border-warn/25 bg-gradient-to-r from-warn/10 to-transparent p-4 text-sm text-warn/90">
          <span className="text-lg" aria-hidden>✦</span>
          <div className="space-y-1">
            {!mercadoPagoEnabled() && <p>Mercado Pago não configurado: o sinal é pago na sua chave Pix e confirmado manualmente aqui.</p>}
            {!whatsappEnabled() && <p>WhatsApp automático desligado: use os botões “WhatsApp” para enviar as mensagens prontas.</p>}
          </div>
        </div>
      )}

      <div className="stagger grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <Stat label="Hoje" value={activeToday.length} hint="atendimentos" accent />
        <Stat label="Marcados neste mês" value={scheduledMonth.length} hint="atendimentos futuros" />
        <Stat label="Faturamento do mês" value={fmtMoney(revenue)} hint={`${done.length} atendimentos`} />
        <Stat label="Novas clientes" value={newCustomers ?? 0} hint={`${noShows} falta(s) no mês`} />
      </div>

      {pendingItems.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 flex items-center gap-3 font-serif text-2xl text-warn">
            <span className="h-2 w-2 animate-pulse rounded-full bg-warn shadow-[0_0_10px] shadow-warn" /> Aguardando sinal
          </h2>
          <div className="stagger space-y-3">
            {pendingItems.map(({ a, messages }) => (
              <AppointmentCard key={a.id} a={a} messages={messages} showDate={fmtDateShort(a.starts_at).slice(0, 5)} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-12">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-2xl"><span className="text-metal">Agenda de hoje</span></h2>
          <Link href="/admin/agenda" className="group text-sm text-lilac">
            Ver tudo <span className="inline-block transition group-hover:translate-x-1">→</span>
          </Link>
        </div>
        {todayItems.length === 0 && (
          <div className="card flex flex-col items-center p-10 text-center">
            <Sparkle size={28} className="twinkle text-lilac" />
            <p className="mt-3 font-serif text-xl">Dia livre por aqui</p>
            <p className="text-sm text-muted">Nenhum atendimento hoje.</p>
          </div>
        )}
        <div className="stagger space-y-3">
          {todayItems.map(({ a, messages }) => (
            <AppointmentCard key={a.id} a={a} messages={messages} />
          ))}
        </div>
      </section>
    </div>
  );
}
