import ActionForm from "@/components/ActionForm";
import PageHeader from "@/components/PageHeader";
import { getSettings } from "@/lib/data";
import { fmtPhone } from "@/lib/format";
import { mercadoPagoEnabled } from "@/lib/payments";
import { whatsappEnabled } from "@/lib/whatsapp";
import { saveSettings } from "../actions";

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "md:col-span-2" : ""}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

export default async function SettingsPage() {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader eyebrow="Sistema" title="Configurações" subtitle="Tudo o que muda aqui vale na hora para o site e para o agendamento." />

      <div className="stagger mb-6 grid gap-3 md:grid-cols-2">
        {[
          { name: "Mercado Pago · Pix automático", on: mercadoPagoEnabled(), off: "Não configurado — Pix manual" },
          { name: "WhatsApp automático · Z-API", on: whatsappEnabled(), off: "Não configurado — envio manual" },
        ].map((i) => (
          <div key={i.name} className="card spot flex items-center gap-4 p-4 text-sm">
            <span className={`relative flex h-3 w-3 ${i.on ? "text-ok" : "text-warn"}`}>
              <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-50" />
              <span className="relative h-3 w-3 rounded-full bg-current" />
            </span>
            <div>
              <p className="font-medium">{i.name}</p>
              <p className={i.on ? "text-ok" : "text-warn"}>{i.on ? "Conectado" : i.off}</p>
            </div>
          </div>
        ))}
      </div>

      <ActionForm action={saveSettings} className="card card-glow rise p-5 md:p-7">
        <h2 className="mb-4 font-serif text-2xl"><span className="text-metal">Negócio</span></h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Nome"><input name="business_name" defaultValue={s.business_name} className="input" /></Field>
          <Field label="WhatsApp da Luana (recebe avisos)"><input name="whatsapp" defaultValue={s.whatsapp ? fmtPhone(s.whatsapp) : ""} className="input" /></Field>
          <Field label="Instagram"><input name="instagram" defaultValue={s.instagram} className="input" placeholder="@luanaribeiro.lash" /></Field>
          <Field label="Chave Pix (usada no Pix manual)"><input name="pix_key" defaultValue={s.pix_key} className="input" /></Field>
          <Field label="Endereço" wide><input name="address" defaultValue={s.address} className="input" /></Field>
        </div>

        <h2 className="mt-10 mb-4 flex items-center gap-3 border-t border-line/70 pt-8 font-serif text-2xl"><span className="text-metal">Agenda</span></h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Intervalo entre opções de horário (min)"><input type="number" name="slot_interval_min" min={5} step={5} defaultValue={s.slot_interval_min} className="input" /></Field>
          <Field label="Pausa entre atendimentos (min)"><input type="number" name="buffer_min" min={0} step={5} defaultValue={s.buffer_min} className="input" /></Field>
          <Field label="Antecedência mínima para agendar (horas)"><input type="number" name="min_advance_hours" min={0} defaultValue={s.min_advance_hours} className="input" /></Field>
          <Field label="Agenda aberta até (dias à frente)"><input type="number" name="max_advance_days" min={1} defaultValue={s.max_advance_days} className="input" /></Field>
          <Field label="Cliente pode cancelar/remarcar até (horas antes)"><input type="number" name="cancel_min_hours" min={0} defaultValue={s.cancel_min_hours} className="input" /></Field>
        </div>

        <h2 className="mt-10 mb-4 flex items-center gap-3 border-t border-line/70 pt-8 font-serif text-2xl"><span className="text-metal">Sinal</span></h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Tipo">
            <select name="deposit_type" defaultValue={s.deposit_type} className="input">
              <option value="none">Sem sinal</option>
              <option value="percent">Porcentagem do valor</option>
              <option value="fixed">Valor fixo (R$)</option>
            </select>
          </Field>
          <Field label="Valor (% ou R$)">
            <input name="deposit_value" defaultValue={s.deposit_type === "fixed" ? (s.deposit_value / 100).toFixed(2).replace(".", ",") : s.deposit_value} className="input" />
          </Field>
          <Field label="Prazo para pagar o Pix (min)"><input type="number" name="payment_timeout_min" min={5} defaultValue={s.payment_timeout_min} className="input" /></Field>
        </div>

        <h2 className="mt-10 mb-4 flex items-center gap-3 border-t border-line/70 pt-8 font-serif text-2xl"><span className="text-metal">Políticas</span></h2>
        <textarea name="policies" rows={7} defaultValue={s.policies} className="input" />
      </ActionForm>
    </div>
  );
}
