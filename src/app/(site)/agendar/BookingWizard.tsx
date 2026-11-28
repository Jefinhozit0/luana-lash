"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import SlotPicker from "@/components/SlotPicker";
import WaitlistForm from "./WaitlistForm";
import { fmtDateLong, fmtDuration, fmtMoney, localToDate } from "@/lib/format";
import type { Service } from "@/lib/types";

type ServiceWithDeposit = Service & { deposit_cents: number };

function maskPhone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export default function BookingWizard({
  services,
  initialServiceId,
  initialDate,
  prefill,
  policies,
}: {
  services: ServiceWithDeposit[];
  initialServiceId: string | null;
  initialDate?: string;
  prefill: { name: string; phone: string; email: string };
  policies: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState(initialServiceId ? 2 : 1);
  const [serviceId, setServiceId] = useState<string | null>(initialServiceId);
  const [slot, setSlot] = useState<{ date: string; time: string } | null>(null);
  const [form, setForm] = useState({ ...prefill, notes: "" });
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const service = services.find((s) => s.id === serviceId);
  const categories = [...new Set(services.map((s) => s.category))];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!service || !slot) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serviceId: service.id, ...slot, ...form }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao agendar.");
        if (res.status === 409) {
          setSlot(null);
          setStep(2);
        }
        return;
      }
      router.push(`/agendamento/${data.id}?t=${data.token}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      {/* Progresso */}
      <ol className="mb-8 flex items-center justify-center gap-3 text-xs tracking-widest uppercase">
        {["Serviço", "Horário", "Seus dados"].map((label, i) => (
          <li key={label} className="flex items-center gap-3">
            <button
              type="button"
              disabled={i + 1 > step}
              onClick={() => setStep(i + 1)}
              className={i + 1 <= step ? "text-lilac" : "text-muted/50"}
            >
              <span className="mr-1 font-serif text-base">{i + 1}.</span> {label}
            </button>
            {i < 2 && <span className="h-px w-6 bg-line" />}
          </li>
        ))}
      </ol>

      {error && <p className="mx-auto mb-6 max-w-xl rounded-lg border border-danger/40 bg-danger/10 p-3 text-center text-sm text-danger">{error}</p>}

      {step === 1 && (
        <div key="passo-1" className="rise space-y-8">
          {categories.map((cat) => (
            <div key={cat}>
              <div className="divider mb-4 text-xs tracking-[0.3em] uppercase">{cat}</div>
              <div className="grid gap-3 sm:grid-cols-2">
                {services.filter((s) => s.category === cat).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setServiceId(s.id);
                      setSlot(null);
                      setStep(2);
                    }}
                    className={`card spot group p-5 text-left ${s.id === serviceId ? "!border-lilac" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-serif text-xl">{s.name}</h3>
                      <span className="font-serif text-xl text-lilac">{fmtMoney(s.price_cents)}</span>
                    </div>
                    {s.description && <p className="mt-1 text-sm text-muted">{s.description}</p>}
                    <p className="mt-3 text-xs tracking-widest text-muted uppercase">{fmtDuration(s.duration_min)}</p>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {step === 2 && service && (
        <div key="passo-2" className="rise">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">
              <span className="text-silver">{service.name}</span> · {fmtDuration(service.duration_min)} · {fmtMoney(service.price_cents)}
            </p>
            <button type="button" onClick={() => setStep(1)} className="text-sm text-lilac hover:underline">Trocar serviço</button>
          </div>
          <SlotPicker serviceId={service.id} initialDate={service.id === initialServiceId ? initialDate : undefined} value={slot} onChange={setSlot} />
          {!slot && <WaitlistForm key={service.id} serviceId={service.id} phone={prefill.phone} />}
          <div className="mt-6 flex justify-end">
            <button type="button" disabled={!slot} onClick={() => setStep(3)} className="btn btn-primary">Continuar</button>
          </div>
        </div>
      )}

      {step === 3 && service && slot && (
        <form key="passo-3" onSubmit={submit} className="rise grid gap-6 md:grid-cols-[1.3fr_1fr]">
          <div className="card space-y-4 p-6">
            <div>
              <label className="label" htmlFor="name">Nome completo</label>
              <input id="name" required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
            </div>
            <div>
              <label className="label" htmlFor="phone">WhatsApp</label>
              <input
                id="phone"
                required
                inputMode="tel"
                placeholder="(11) 99999-9999"
                className="input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: maskPhone(e.target.value) })}
                autoComplete="tel"
              />
            </div>
            <div>
              <label className="label" htmlFor="email">E-mail</label>
              <input id="email" type="email" required className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
            </div>
            <div>
              <label className="label" htmlFor="notes">Observações (opcional)</label>
              <textarea
                id="notes"
                rows={3}
                className="input"
                placeholder="Alergias, primeira vez, efeito desejado..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            {policies && (
              <details className="rounded-lg border border-line p-3 text-sm text-muted">
                <summary className="cursor-pointer text-silver">Políticas de atendimento</summary>
                <p className="mt-2 whitespace-pre-line">{policies}</p>
              </details>
            )}
            <label className="flex items-start gap-2 text-sm text-muted">
              <input type="checkbox" required checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1 accent-[#b89ce0]" />
              Li e concordo com as políticas de atendimento.
            </label>
          </div>

          <aside className="card h-fit p-6">
            <p className="eyebrow">Resumo</p>
            <h3 className="mt-3 font-serif text-2xl">{service.name}</h3>
            <p className="mt-1 capitalize text-muted">{fmtDateLong(localToDate(slot.date, slot.time))}</p>
            <p className="font-serif text-3xl text-lilac">{slot.time}</p>
            <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Duração</dt><dd>{fmtDuration(service.duration_min)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Valor</dt><dd>{fmtMoney(service.price_cents)}</dd></div>
              {service.deposit_cents > 0 && (
                <>
                  <div className="flex justify-between text-lilac-soft"><dt>Sinal via Pix agora</dt><dd>{fmtMoney(service.deposit_cents)}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">Restante no dia</dt><dd>{fmtMoney(service.price_cents - service.deposit_cents)}</dd></div>
                </>
              )}
            </dl>
            <button type="submit" disabled={submitting} className="btn btn-primary mt-6 w-full">
              {submitting ? "Reservando..." : service.deposit_cents > 0 ? "Reservar e pagar sinal" : "Confirmar agendamento"}
            </button>
            <button type="button" onClick={() => setStep(2)} className="mt-3 w-full text-sm text-muted hover:text-lilac">Alterar horário</button>
          </aside>
        </form>
      )}
    </div>
  );
}
