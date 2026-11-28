"use client";

import { useState } from "react";

export default function WaitlistForm({ serviceId, phone }: { serviceId: string; phone: string }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ error?: string; bookingUrl?: string; ok?: boolean; notified?: boolean }>({});

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setPending(true);
    setResult({});
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serviceId, phone: fields.get("phone"), period: fields.get("period"), consent: fields.has("consent") }),
      });
      setResult(await response.json());
    } catch {
      setResult({ error: "Não foi possível entrar na lista agora." });
    } finally {
      setPending(false);
    }
  }

  return (
    <details className="card p-5">
      <summary className="cursor-pointer text-sm text-lilac-soft">Quero um aviso se abrir uma vaga</summary>
      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">WhatsApp
          <input name="phone" type="tel" autoComplete="tel" defaultValue={phone} maxLength={25} required className="input mt-1" />
        </label>
        <label className="text-sm">Melhor período
          <select name="period" className="input mt-1">
            <option value="any">Qualquer horário</option>
            <option value="morning">Manhã</option>
            <option value="afternoon">Tarde</option>
            <option value="evening">Noite</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="consent" required /> Aceito receber um aviso de vaga por WhatsApp.
        </label>
        <div className="sm:col-span-2">
          <button disabled={pending || result.ok} className="btn btn-ghost btn-sm">Entrar na lista de espera</button>
          {result.error && <p role="alert" className="mt-2 text-sm text-danger">{result.error}</p>}
          {result.ok && <p role="status" className="mt-2 text-sm">{result.notified
            ? "Já enviamos um aviso de vaga para este serviço e período nos últimos 30 dias."
            : "Você está na lista. Vamos avisar se abrir uma vaga no período escolhido."}</p>}
          {result.bookingUrl && <p role="status" className="mt-2 text-sm">Já há uma vaga nesse período. <a href={result.bookingUrl} className="underline">Ver horários</a></p>}
        </div>
      </form>
    </details>
  );
}
