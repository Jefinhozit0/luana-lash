import Link from "next/link";
import AppointmentCard from "@/components/AppointmentCard";
import PageHeader from "@/components/PageHeader";
import { Sparkle } from "@/components/Decor";
import { dashboardPeriod, getDashboardAppointments, newDashboardCustomers, withMessages } from "@/lib/admin-data";
import { db } from "@/lib/supabase/admin";
import { fmtDateLong, fmtDateShort, fmtMoney } from "@/lib/format";
import { mercadoPagoEnabled } from "@/lib/payments";
import { whatsappEnabled } from "@/lib/whatsapp";
import type { AppointmentWithCustomer } from "@/lib/types";

function Stat({ href, label, value, hint, accent }: { href: string; label: string; value: string | number; hint?: string; accent?: boolean }) {
  return (
    <Link href={href} prefetch={false} className={`card spot group relative block overflow-hidden p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lilac ${accent ? "card-glow" : ""}`}>
      <Sparkle size={60} className="pointer-events-none absolute -top-4 -right-4 text-lilac/[0.06]" />
      <p className="text-[0.68rem] tracking-[0.2em] text-muted uppercase">{label}</p>
      <p className={`mt-3 font-serif text-3xl md:text-4xl ${accent ? "text-lilac-metal" : "text-metal"}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      <span aria-hidden className="mt-3 block text-xs text-lilac group-hover:underline">Ver detalhes →</span>
    </Link>
  );
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default async function AdminHome() {
  const period = dashboardPeriod();
  const supabase = db();
  await supabase.rpc("expire_pending_payments");

  const [{ today: todays, activeToday, scheduled, revenue: done, absences }, { data: pending }, { count: newCustomers, error: customersError }] = await Promise.all([
    getDashboardAppointments(period),
    supabase.from("appointments").select("*, customers(*)").eq("status", "pending_payment").order("starts_at"),
    newDashboardCustomers(period, true),
  ]);

  if (customersError) throw customersError;
  const revenue = done.reduce((s, a) => s + a.price_cents, 0);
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
        <Stat href="/admin/indicadores/hoje" label="Hoje" value={activeToday.length} hint="atendimentos" accent />
        <Stat href="/admin/indicadores/marcados" label="Marcados neste mês" value={scheduled.length} hint="atendimentos futuros" />
        <Stat href="/admin/indicadores/faturamento" label="Faturamento do mês" value={fmtMoney(revenue)} hint={`${done.length} atendimentos`} />
        <Stat href="/admin/indicadores/novas-clientes" label="Novas clientes" value={newCustomers ?? 0} hint={`${absences.length} falta(s) no mês`} />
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
