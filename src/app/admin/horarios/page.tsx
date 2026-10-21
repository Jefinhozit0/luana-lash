import ActionForm from "@/components/ActionForm";
import PageHeader from "@/components/PageHeader";
import { db } from "@/lib/supabase/admin";
import { getBusinessHours } from "@/lib/data";
import { fmtDateTime, todayKey } from "@/lib/format";
import { WEEKDAYS, type TimeOff } from "@/lib/types";
import { addTimeOff, saveBusinessHours } from "../actions";
import RemoveTimeOff from "./RemoveTimeOff";

const t = (v: string | null) => v?.slice(0, 5) ?? "";

export default async function HoursPage() {
  const [hours, { data: offs }] = await Promise.all([
    getBusinessHours(),
    db().from("time_off").select("*").gte("ends_at", new Date().toISOString()).order("starts_at"),
  ]);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Disponibilidade" title="Horários" subtitle="O site só oferece horários dentro do expediente e fora dos bloqueios." />

      <section className="card card-glow rise mb-8 p-5 md:p-6" style={{ "--d": "200ms" } as React.CSSProperties}>
        <h2 className="mb-4 font-serif text-2xl"><span className="text-metal">Expediente semanal</span></h2>
        <ActionForm action={saveBusinessHours}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-xs text-muted uppercase">
                <tr><th className="py-2">Dia</th><th>Aberto</th><th>Início</th><th>Fim</th><th>Pausa de</th><th>até</th></tr>
              </thead>
              <tbody>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const h = hours.find((x) => x.weekday === d);
                  return (
                    <tr key={d} className="border-t border-line/70 transition hover:bg-lilac/[0.03]">
                      <td className="py-2.5 pr-3 font-serif text-lg">{WEEKDAYS[d]}</td>
                      <td><input type="checkbox" name={`open_${d}`} defaultChecked={h?.is_open} className="accent-[#b89ce0]" /></td>
                      <td className="pr-2"><input type="time" name={`start_${d}`} defaultValue={t(h?.open_time ?? null)} className="input !py-1.5" /></td>
                      <td className="pr-2"><input type="time" name={`end_${d}`} defaultValue={t(h?.close_time ?? null)} className="input !py-1.5" /></td>
                      <td className="pr-2"><input type="time" name={`break_start_${d}`} defaultValue={t(h?.break_start ?? null)} className="input !py-1.5" /></td>
                      <td><input type="time" name={`break_end_${d}`} defaultValue={t(h?.break_end ?? null)} className="input !py-1.5" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ActionForm>
      </section>

      <section className="card rise p-5 md:p-6" style={{ "--d": "320ms" } as React.CSSProperties}>
        <h2 className="mb-1 font-serif text-2xl"><span className="text-metal">Bloqueios</span></h2>
        <p className="mb-4 text-sm text-muted">Folgas, feriados, cursos ou compromissos — esses horários somem do site.</p>
        <ActionForm action={addTimeOff} submitLabel="Bloquear" resetOnSuccess>
          <div className="grid gap-3 md:grid-cols-5">
            <div><label className="label">De</label><input type="date" name="start_date" required defaultValue={todayKey()} className="input" /></div>
            <div><label className="label">Hora início</label><input type="time" name="start_time" className="input" /></div>
            <div><label className="label">Até</label><input type="date" name="end_date" className="input" /></div>
            <div><label className="label">Hora fim</label><input type="time" name="end_time" className="input" /></div>
            <div><label className="label">Motivo</label><input name="reason" className="input" placeholder="Folga" /></div>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" name="all_day" defaultChecked className="accent-[#b89ce0]" /> Dia(s) inteiro(s)
          </label>
        </ActionForm>

        <div className="stagger mt-6 space-y-2">
          {((offs ?? []) as TimeOff[]).map((o) => (
            <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/70 bg-ink/30 px-4 py-3 text-sm transition hover:border-lilac/40">
              <span className="flex items-center gap-3">
                <span className="h-2 w-2 rounded-full bg-lilac shadow-[0_0_8px_rgba(184,156,224,0.9)]" />
                {fmtDateTime(o.starts_at)} → {fmtDateTime(o.ends_at)} {o.reason && <span className="text-muted">· {o.reason}</span>}
              </span>
              <RemoveTimeOff id={o.id} />
            </div>
          ))}
          {!offs?.length && <p className="py-3 text-sm text-muted">Nenhum bloqueio futuro.</p>}
        </div>
      </section>
    </div>
  );
}
