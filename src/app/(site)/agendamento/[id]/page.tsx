import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/data";
import { canClientChange } from "@/lib/booking";
import { fmtDateLong, fmtMoney, timeKey, waLink } from "@/lib/format";
import { mercadoPagoEnabled } from "@/lib/payments";
import { STATUS_LABEL, type Appointment } from "@/lib/types";
import { LashOrnament, Sparkles } from "@/components/Decor";
import PixPayment from "./PixPayment";
import ManageButtons from "./ManageButtons";

export const metadata = { title: "Seu agendamento · Luana Ribeiro" };

const d = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

function CheckBadge() {
  return (
    <div className="relative mx-auto h-20 w-20">
      <span className="check-ring absolute inset-0 rounded-full border border-ok/60" />
      <span className="check-ring absolute inset-0 rounded-full border border-ok/40" style={{ animationDelay: "0.9s" }} />
      <div className="zoom-in relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-ok/30 to-ok/5 shadow-[0_0_40px_-6px_rgba(143,214,176,0.7)]">
        <svg viewBox="0 0 24 24" className="h-9 w-9 text-ok" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path className="check-path" d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </div>
    </div>
  );
}

export default async function AppointmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ id }, { t }] = await Promise.all([params, searchParams]);
  const supabase = db();
  await supabase.rpc("expire_pending_payments");
  const { data } = await supabase.from("appointments").select("*, customers(name)").eq("id", id).maybeSingle();
  if (!data || !t || data.manage_token !== t) notFound();
  const a = data as Appointment & { customers: { name: string } };
  const settings = await getSettings();
  const when = `${fmtDateLong(a.starts_at)} às ${timeKey(a.starts_at)}`;
  const statusColor = {
    pending_payment: "text-warn",
    confirmed: "text-ok",
    completed: "text-lilac",
    cancelled: "text-danger",
    no_show: "text-danger",
  }[a.status];

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className={`pulse-glow absolute top-0 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full orb ${a.status === "confirmed" ? "bg-ok/10" : "bg-lilac-deep/20"}`} />
      </div>
      {a.status === "confirmed" && <Sparkles />}

      <div className="relative mx-auto max-w-2xl px-4 py-12 md:py-16">
        {a.status === "confirmed" && (
          <div className="mb-8 text-center">
            <CheckBadge />
            <h1 className="rise mt-6 font-serif text-4xl md:text-5xl" style={d(300)}><span className="text-metal shimmer">Horário confirmado!</span></h1>
            <p className="rise mt-2 text-muted" style={d(420)}>Você receberá a confirmação e um lembrete na véspera pelo WhatsApp. 💜</p>
          </div>
        )}
        {a.status === "pending_payment" && (
          <div className="mb-8 text-center">
            <p className="eyebrow rise">Quase lá</p>
            <h1 className="rise mt-3 font-serif text-4xl md:text-5xl" style={d(120)}><span className="text-metal shimmer">Garanta seu horário</span></h1>
            <LashOrnament className="mx-auto mt-3" width={130} />
          </div>
        )}

        {/* Cartão estilo "ingresso" */}
        <div className="card card-glow rise overflow-hidden" style={d(500)}>
          <div className="p-6 md:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Seu agendamento</p>
                <h2 className="mt-2 font-serif text-3xl md:text-4xl"><span className="text-lilac-metal">{a.service_name}</span></h2>
                <p className="mt-1 capitalize text-silver">{fmtDateLong(a.starts_at)}</p>
                <p className="font-serif text-4xl text-lilac">{timeKey(a.starts_at)}</p>
              </div>
              <span className={`badge ${statusColor}`}>{STATUS_LABEL[a.status]}</span>
            </div>
          </div>

          {/* Picote */}
          <div className="relative flex items-center" aria-hidden>
            <span className="absolute -left-3 h-6 w-6 rounded-full bg-ink" />
            <span className="mx-5 h-px flex-1 border-t border-dashed border-line" />
            <span className="absolute -right-3 h-6 w-6 rounded-full bg-ink" />
          </div>

          <dl className="grid grid-cols-2 gap-y-3 p-6 text-sm md:px-8">
            <dt className="text-muted">Cliente</dt><dd className="text-right">{a.customers.name}</dd>
            <dt className="text-muted">Valor</dt><dd className="text-right">{fmtMoney(a.price_cents)}</dd>
            {a.deposit_cents > 0 && (
              <>
                <dt className="text-muted">Sinal</dt>
                <dd className={`text-right ${a.deposit_paid ? "text-ok" : ""}`}>{fmtMoney(a.deposit_cents)} {a.deposit_paid ? "✓ pago" : ""}</dd>
                <dt className="text-muted">Restante no dia</dt>
                <dd className="text-right">{fmtMoney(a.price_cents - (a.deposit_paid ? a.deposit_cents : 0))}</dd>
              </>
            )}
            {settings.address && (<><dt className="text-muted">Local</dt><dd className="text-right">{settings.address}</dd></>)}
          </dl>

          {a.status === "pending_payment" && (
            <div className="border-t border-line/70 bg-ink/30 p-6 md:p-8">
              {mercadoPagoEnabled() && a.pix_qr_code ? (
                <PixPayment
                  id={a.id}
                  token={a.manage_token}
                  amount={fmtMoney(a.deposit_cents)}
                  qrCode={a.pix_qr_code}
                  qrBase64={a.pix_qr_base64}
                  expiresAt={a.payment_expires_at}
                />
              ) : (
                <div className="space-y-4 text-center text-sm">
                  <p className="font-serif text-2xl text-lilac-soft">Pague o sinal de {fmtMoney(a.deposit_cents)}</p>
                  {settings.pix_key && (
                    <div className="mx-auto max-w-sm rounded-xl border border-lilac/30 bg-lilac/5 p-4">
                      <p className="text-xs tracking-widest text-muted uppercase">Chave Pix</p>
                      <p className="mt-1 font-mono text-lg break-all text-lilac-soft select-all">{settings.pix_key}</p>
                    </div>
                  )}
                  <p className="mx-auto max-w-sm text-muted">Depois envie o comprovante pelo WhatsApp. Seu horário fica reservado e será confirmado assim que o pagamento for conferido.</p>
                  {settings.whatsapp && (
                    <a
                      className="btn btn-primary"
                      href={waLink(settings.whatsapp, `Olá, Luana! Segue o comprovante do sinal do meu horário: ${a.service_name} – ${when}. Nome: ${a.customers.name}`)}
                    >
                      Enviar comprovante
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {a.status === "cancelled" && a.cancel_reason && (
            <p className="border-t border-line/70 px-6 py-4 text-sm text-muted md:px-8">Motivo: {a.cancel_reason}</p>
          )}

          <div className="flex flex-wrap gap-3 border-t border-line/70 p-6 md:px-8">
            {canClientChange(a, settings.cancel_min_hours) && <ManageButtons id={a.id} token={a.manage_token} />}
            {a.status === "cancelled" && <Link href="/agendar" className="btn btn-primary">Agendar novamente</Link>}
            {settings.whatsapp && (
              <a href={waLink(settings.whatsapp, `Olá, Luana! Sobre meu horário de ${a.service_name} (${when})...`)} className="btn btn-ghost hover:!border-ok hover:!text-ok">
                Falar no WhatsApp
              </a>
            )}
          </div>
        </div>

        <p className="rise mt-6 text-center text-xs text-muted" style={d(700)}>
          Guarde este link para consultar, remarcar ou cancelar seu horário. Ou{" "}
          <Link href="/cadastro" className="text-lilac hover:underline">crie uma conta</Link> com o mesmo e-mail para ver todo o seu histórico.
        </p>
      </div>
    </div>
  );
}
