"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { markDepositPaid, setAppointmentStatus } from "@/app/admin/actions";
import { fmtDateShort, fmtDuration, fmtMoney, fmtPhone, timeKey, waLink } from "@/lib/format";
import { STATUS_LABEL, type AppointmentStatus, type AppointmentWithCustomer } from "@/lib/types";

const STATUS_COLOR: Record<AppointmentStatus, string> = {
  pending_payment: "text-warn",
  confirmed: "text-ok",
  completed: "text-lilac",
  cancelled: "text-danger",
  no_show: "text-danger",
};

const STATUS_BAR: Record<AppointmentStatus, string> = {
  pending_payment: "from-warn/80 to-warn/10",
  confirmed: "from-ok/80 to-ok/10",
  completed: "from-lilac/80 to-lilac/10",
  cancelled: "from-danger/50 to-transparent",
  no_show: "from-danger/50 to-transparent",
};

export default function AppointmentCard({
  a,
  messages,
  showDate,
}: {
  a: AppointmentWithCustomer;
  /** Mensagens prontas (geradas no servidor) para os botões de WhatsApp manual */
  messages: { confirmation: string; reminder: string; depositExpired?: boolean; rebooked?: boolean };
  showDate?: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const active = a.status === "pending_payment" || a.status === "confirmed";
  const past = Date.parse(a.starts_at) < Date.now();
  const inProgress = past && Date.parse(a.ends_at) > Date.now() && active;

  const run = (fn: () => Promise<{ error?: string }>) =>
    start(async () => {
      const r = await fn();
      setError(r.error ?? "");
    });

  return (
    <div
      className={`card spot overflow-hidden transition-opacity ${pending ? "pointer-events-none opacity-60" : ""} ${
        !active && a.status !== "completed" ? "opacity-55 hover:opacity-90" : ""
      }`}
    >
      {/* Faixa lateral com a cor do status */}
      <span className={`absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b ${STATUS_BAR[a.status]}`} aria-hidden />

      <div className="flex flex-wrap items-start justify-between gap-3 p-4 pl-5 md:p-5 md:pl-6">
        <div className="flex gap-4 md:gap-5">
          <div className="flex min-w-[64px] flex-col items-center justify-center rounded-xl border border-line/80 bg-ink/50 px-3 py-2 text-center">
            {showDate && <p className="text-[0.65rem] tracking-widest text-muted uppercase">{showDate}</p>}
            <p className="font-serif text-2xl leading-none text-lilac-metal">{timeKey(a.starts_at)}</p>
            <p className="mt-1 text-[0.7rem] text-muted">até {timeKey(a.ends_at)}</p>
          </div>
          <div className="min-w-0">
            <Link href={`/admin/clientes/${a.customer_id}`} className="font-serif text-xl text-silver transition hover:text-lilac-soft">
              {a.customers.name}
            </Link>
            <p className="text-sm text-muted">
              {a.service_name} <span className="text-line">•</span> {fmtDuration(a.duration_min)} <span className="text-line">•</span>{" "}
              <span className="text-silver">{fmtMoney(a.price_cents)}</span>
            </p>
            <p className="mt-0.5 text-xs text-muted">{fmtPhone(a.customers.phone)}</p>
            {a.deposit_cents > 0 && (
              <p className={`mt-1 text-xs ${a.deposit_paid ? "text-ok/80" : "text-warn/90"}`}>
                Sinal {fmtMoney(a.deposit_cents)} {a.deposit_paid ? "✓ pago" : messages.depositExpired ? "· vencido" : "· pendente"}
              </p>
            )}
            {a.deposit_reminder_sent_at && <p className="mt-1 text-xs text-muted">Lembrete do Pix enviado em {fmtDateShort(a.deposit_reminder_sent_at)} às {timeKey(a.deposit_reminder_sent_at)}</p>}
            {messages.depositExpired && a.payment_expires_at && (
              <div className="mt-1 space-y-1 text-xs text-muted">
                <p>Prazo encerrado em {fmtDateShort(a.payment_expires_at)} às {timeKey(a.payment_expires_at)}</p>
                <p>{a.deposit_expiry_followup_sent_at
                  ? `Aviso enviado em ${fmtDateShort(a.deposit_expiry_followup_sent_at)} às ${timeKey(a.deposit_expiry_followup_sent_at)}`
                  : "Aviso de vencimento sem registro de envio"}</p>
                {messages.rebooked && <p className="text-ok">Cliente confirmou outra reserva após o vencimento</p>}
                {a.deposit_paid && <p className="text-warn">Pix recebido. Revise o atendimento com a cliente.</p>}
              </div>
            )}
            {a.notes && <p className="mt-2 rounded-lg bg-lilac/5 px-2.5 py-1.5 text-xs text-lilac-soft">“{a.notes}”</p>}
            {a.customers.notes && <p className="mt-1.5 text-xs text-muted">Ficha: {a.customers.notes}</p>}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className={`badge ${STATUS_COLOR[a.status]}`}>{STATUS_LABEL[a.status]}</span>
          {inProgress && <span className="badge animate-pulse text-lilac">Em atendimento</span>}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-line/70 bg-ink/20 px-4 py-3 pl-5 md:pl-6">
        {a.status === "pending_payment" && (
          <button className="btn btn-primary btn-sm" onClick={() => run(() => markDepositPaid(a.id))}>Sinal recebido</button>
        )}
        {active && past && (
          <>
            <button className="btn btn-ghost btn-sm hover:!border-ok hover:!text-ok" onClick={() => run(() => setAppointmentStatus(a.id, "completed"))}>Concluído</button>
            <button className="btn btn-ghost btn-sm" onClick={() => run(() => setAppointmentStatus(a.id, "no_show"))}>Faltou</button>
          </>
        )}
        {active && (
          <>
            <a
              className="btn btn-ghost btn-sm hover:!border-ok hover:!text-ok"
              target="_blank"
              href={waLink(a.customers.phone, a.status === "confirmed" && !past ? messages.reminder : messages.confirmation)}
            >
              WhatsApp
            </a>
            <Link className="btn btn-ghost btn-sm" href={`/admin/agenda/remarcar/${a.id}`}>Remarcar</Link>
            <button
              className="btn btn-ghost btn-sm hover:!border-danger hover:!text-danger"
              onClick={() => confirm("Cancelar este horário? A cliente será avisada.") && run(() => setAppointmentStatus(a.id, "cancelled"))}
            >
              Cancelar
            </button>
          </>
        )}
        {(a.status === "no_show" || a.status === "completed") && (
          <button className="btn btn-ghost btn-sm" onClick={() => run(() => setAppointmentStatus(a.id, a.status === "no_show" ? "completed" : "no_show"))}>
            Marcar como {a.status === "no_show" ? "concluído" : "falta"}
          </button>
        )}
        {pending && <span className="self-center text-xs text-muted">Salvando...</span>}
        {error && <span className="self-center text-sm text-danger">{error}</span>}
      </div>
    </div>
  );
}
