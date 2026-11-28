"use client";

import { useEffect, useMemo, useState } from "react";
import { addDays, fmtDateLong, localToDate, todayKey, weekdayOf } from "@/lib/format";

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];

function monthBounds(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const first = `${ym}-01`;
  const nextMonth = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return { first, last: addDays(nextMonth, -1) };
}

function shiftMonth(ym: string, delta: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default function SlotPicker({
  serviceId,
  ignoreId,
  initialDate,
  value,
  onChange,
}: {
  serviceId: string;
  ignoreId?: string;
  initialDate?: string;
  value: { date: string; time: string } | null;
  onChange: (v: { date: string; time: string } | null) => void;
}) {
  const today = todayKey();
  const preferredDate = initialDate && initialDate >= today ? initialDate : undefined;
  const [month, setMonth] = useState((preferredDate ?? today).slice(0, 7));
  const [days, setDays] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string | null>(value?.date ?? preferredDate ?? null);

  useEffect(() => {
    const { first, last } = monthBounds(month);
    const params = new URLSearchParams({ serviceId, from: first, to: last });
    if (ignoreId) params.set("ignore", ignoreId);
    let cancelled = false;
    setLoading(true);
    fetch(`/api/availability?${params}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setDays(d.days ?? {});
        // Seleciona automaticamente o primeiro dia livre do mês
        setSelectedDate((cur) => (cur && d.days?.[cur]?.length ? cur : Object.keys(d.days ?? {})[0] ?? null));
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [serviceId, ignoreId, month]);

  const grid = useMemo(() => {
    const { first, last } = monthBounds(month);
    const cells: (string | null)[] = Array(weekdayOf(first)).fill(null);
    for (let d = first; d <= last; d = addDays(d, 1)) cells.push(d);
    return cells;
  }, [month]);

  const slots = selectedDate ? days[selectedDate] ?? [] : [];
  const [y, m] = month.split("-").map(Number);

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMonth(shiftMonth(month, -1))}
            disabled={month <= today.slice(0, 7)}
            className="btn btn-ghost btn-sm"
            aria-label="Mês anterior"
          >‹</button>
          <p className="font-serif text-xl">{MONTHS[m - 1]} {y}</p>
          <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} className="btn btn-ghost btn-sm" aria-label="Próximo mês">›</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">
          {WEEK.map((w, i) => <div key={i} className="py-1">{w}</div>)}
        </div>
        <div className={`grid grid-cols-7 gap-1 ${loading ? "opacity-40" : ""}`}>
          {grid.map((d, i) => {
            if (!d) return <div key={i} />;
            const available = Boolean(days[d]?.length);
            const selected = d === selectedDate;
            return (
              <button
                key={d}
                type="button"
                disabled={!available}
                onClick={() => {
                  setSelectedDate(d);
                  onChange(null);
                }}
                className={`relative aspect-square rounded-full text-sm transition duration-300 ${
                  selected
                    ? "pop bg-gradient-to-br from-lilac-soft to-lilac-deep font-medium text-ink shadow-[0_0_20px_-4px_rgba(184,156,224,0.9)]"
                    : available
                      ? "text-silver hover:scale-110 hover:bg-lilac/20 after:absolute after:bottom-[14%] after:left-1/2 after:h-1 after:w-1 after:-translate-x-1/2 after:rounded-full after:bg-lilac"
                      : "text-muted/30"
                } ${d === today && !selected ? "ring-1 ring-lilac/50" : ""}`}
              >
                {Number(d.slice(8))}
              </button>
            );
          })}
        </div>
        {!loading && Object.keys(days).length === 0 && (
          <p className="mt-4 text-center text-sm text-muted">Sem horários livres neste mês. Veja o próximo ›</p>
        )}
      </div>

      <div className="card p-5">
        {selectedDate ? (
          <>
            <p key={`t-${selectedDate}`} className="fade-in mb-4 font-serif text-xl capitalize">
              {fmtDateLong(localToDate(selectedDate, "12:00"))}
            </p>
            {loading && (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-hidden>
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className="h-10 animate-pulse rounded-lg bg-surface-2" />
                ))}
              </div>
            )}
            <div key={selectedDate} className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {!loading && slots.map((t, i) => {
                const active = value?.date === selectedDate && value.time === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onChange({ date: selectedDate, time: t })}
                    style={{ "--d": `${i * 35}ms` } as React.CSSProperties}
                    className={`rise rounded-lg border py-2 text-sm transition duration-300 ${
                      active
                        ? "pop border-lilac bg-gradient-to-br from-lilac-soft to-lilac-deep font-medium text-ink shadow-[0_0_18px_-4px_rgba(184,156,224,0.9)]"
                        : "border-line hover:-translate-y-0.5 hover:border-lilac hover:text-lilac-soft"
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
            {!loading && slots.length === 0 && <p className="text-sm text-muted">Nenhum horário livre neste dia.</p>}
          </>
        ) : (
          <p className="text-sm text-muted">{loading ? "Carregando agenda..." : "Escolha um dia no calendário."}</p>
        )}
      </div>
    </div>
  );
}
