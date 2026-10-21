"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/(site)/auth-actions";

type Field = { name: string; label: string; type?: string; autoComplete?: string; placeholder?: string };

export default function AuthForm({
  action,
  fields,
  submitLabel,
  hidden,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  fields: Field[];
  submitLabel: string;
  hidden?: Record<string, string>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="space-y-4">
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {fields.map((f) => (
        <div key={f.name}>
          <label className="label" htmlFor={f.name}>{f.label}</label>
          <input
            id={f.name}
            name={f.name}
            type={f.type ?? "text"}
            required
            autoComplete={f.autoComplete}
            placeholder={f.placeholder}
            className="input"
          />
        </div>
      ))}
      {state.error && <p key={state.error} className="rise rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{state.error}</p>}
      {state.message && <p className="rise rounded-xl border border-ok/30 bg-ok/10 px-4 py-3 text-sm text-ok">{state.message}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? "Aguarde..." : submitLabel}
      </button>
    </form>
  );
}
