import Link from "next/link";
import ActionForm from "@/components/ActionForm";
import AppointmentCard from "@/components/AppointmentCard";
import PageHeader from "@/components/PageHeader";
import { Sparkle } from "@/components/Decor";
import { getAppointmentsBetween, withMessages } from "@/lib/admin-data";
import { getServices } from "@/lib/data";
import { addDays, dateKey, fmtDateLong, fmtDateShort, fmtMoney, localToDate, todayKey, weekdayOf } from "@/lib/format";
import { WEEKDAYS } from "@/lib/types";
import { adminCreateAppointment } from "../actions";

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ d?: string; v?: string; novo?: string }> }) {
  const sp = await searchParams;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.d ?? "") ? sp.d! : todayKey();
  const view = sp.v === "semana" ? "semana" : "dia";
  const span = view === "semana" ? 7 : 1;
  const [list, services] = await Promise.all([
    getAppointmentsBetween(localToDate(day, "00:00").toISOString(), localToDate(addDays(day, span), "00:00").toISOString()),
    getServices(false),
  ]);
  const items = await withMessages(list);
  const expected = list.filter((a) => a.status !== "cancelled" && a.status !== "no_show").reduce((s, a) => s + a.price_cents, 0);
  const link = (d: string, v = view) => `/admin/agenda?d=${d}&v=${v}`;
  const today = todayKey();

  // Faixa com os 7 dias a partir de `day`, com quantidade de atendimentos (na visão semana)
  const strip = Array.from({ length: 7 }, (_, i) => addDays(view === "semana" ? day : addDays(day, -3), i));
  const countByDay = list.reduce<Record<string, number>>((acc, a) => {
    if (a.status !== "cancelled") acc[dateKey(a.starts_at)] = (acc[dateKey(a.starts_at)] ?? 0) + 1;
    return acc;
  }, {});

  const title =
    view === "dia"
      ? fmtDateLong(localToDate(day, "12:00"))
      : `${fmtDateShort(localToDate(day, "12:00")).slice(0, 5)} a ${fmtDateShort(localToDate(addDays(day, 6), "12:00")).slice(0, 5)}`;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="Agenda"
        title={title}
        subtitle={`${list.filter((a) => a.status !== "cancelled").length} atendimento(s) · previsto ${fmtMoney(expected)}`}
        actions={
          <>
            <div className="flex overflow-hidden rounded-full border border-line">
              {(["dia", "semana"] as const).map((v) => (
                <Link
                  key={v}
                  href={link(day, v)}
                  className={`px-4 py-1.5 text-xs tracking-widest uppercase transition ${view === v ? "bg-lilac/15 text-lilac-soft" : "text-muted hover:text-silver"}`}
                >
                  {v}
                </Link>
              ))}
            </div>
            <form action="/admin/agenda" className="flex gap-2">
              <input type="hidden" name="v" value={view} />
              <input type="date" name="d" defaultValue={day} className="input !w-auto !py-1.5 text-sm" />
              <button className="btn btn-ghost btn-sm">Ir</button>
            </form>
          </>
        }
      />

      {/* Navegação por dias */}
      <div className="rise mb-6 flex items-center gap-2" style={{ "--d": "240ms" } as React.CSSProperties}>
        <Link href={link(addDays(day, -span))} className="btn btn-ghost btn-sm !px-3" aria-label="Anterior">‹</Link>
        <div className="grid flex-1 grid-cols-7 gap-1.5">
          {strip.map((d) => {
            const selected = view === "dia" ? d === day : false;
            return (
              <Link
                key={d}
                href={link(d, "dia")}
                className={`relative flex flex-col items-center rounded-xl border py-2 transition duration-300 ${
                  selected
                    ? "border-lilac bg-gradient-to-b from-lilac/20 to-lilac/5 shadow-[0_0_20px_-6px_rgba(184,156,224,0.8)]"
                    : "border-line/70 hover:-translate-y-0.5 hover:border-lilac/50"
                }`}
              >
                <span className="text-[0.6rem] tracking-widest text-muted uppercase">{WEEKDAYS[weekdayOf(d)].slice(0, 3)}</span>
                <span className={`font-serif text-xl ${d === today ? "text-lilac" : "text-silver"}`}>{Number(d.slice(8))}</span>
                {view === "semana" && countByDay[d] ? (
                  <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-lilac px-1 text-[0.65rem] font-medium text-ink">
                    {countByDay[d]}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
        <Link href={link(addDays(day, span))} className="btn btn-ghost btn-sm !px-3" aria-label="Próximo">›</Link>
        {day !== today && <Link href={link(today)} className="btn btn-ghost btn-sm hidden sm:inline-flex">Hoje</Link>}
      </div>

      <details id="novo" open={sp.novo === "1"} className="panel card card-glow rise mb-8 p-5" style={{ "--d": "300ms" } as React.CSSProperties}>
        <summary className="cursor-pointer font-serif text-xl text-lilac-soft">Novo agendamento / encaixe</summary>
        <ActionForm action={adminCreateAppointment} submitLabel="Agendar" resetOnSuccess className="mt-5">
          <div className="grid gap-3 md:grid-cols-3">
            <div><label className="label">Nome</label><input name="name" required className="input" /></div>
            <div><label className="label">WhatsApp</label><input name="phone" required className="input" placeholder="(11) 99999-9999" /></div>
            <div><label className="label">E-mail (opcional)</label><input name="email" type="email" className="input" /></div>
            <div>
              <label className="label">Serviço</label>
              <select name="service_id" required className="input">
                {services.map((s) => <option key={s.id} value={s.id}>{s.name} ({fmtMoney(s.price_cents)})</option>)}
              </select>
            </div>
            <div><label className="label">Data</label><input name="date" type="date" required defaultValue={day} className="input" /></div>
            <div><label className="label">Horário</label><input name="time" type="time" required className="input" /></div>
            <div><label className="label">Valor (vazio = do serviço)</label><input name="price" className="input" placeholder="150,00" /></div>
            <div className="md:col-span-2"><label className="label">Observações</label><input name="notes" className="input" /></div>
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" name="notify" defaultChecked /> Enviar confirmação por WhatsApp
          </label>
        </ActionForm>
      </details>

      {items.length === 0 && (
        <div className="card rise flex flex-col items-center p-12 text-center">
          <Sparkle size={30} className="twinkle text-lilac" />
          <p className="mt-3 font-serif text-2xl">Agenda livre</p>
          <p className="text-sm text-muted">Nenhum atendimento neste período.</p>
        </div>
      )}
      <div className="stagger space-y-3">
        {items.map(({ a, messages }) => (
          <AppointmentCard
            key={a.id}
            a={a}
            messages={messages}
            showDate={view === "semana" ? fmtDateShort(a.starts_at).slice(0, 5) : undefined}
          />
        ))}
      </div>
    </div>
  );
}
