"use client";

import { useActionState, useEffect, useRef } from "react";
import type { ActionResult } from "@/app/admin/actions";

/** Formulário para server actions do painel, com mensagem de sucesso/erro. */
export default function ActionForm({
  action,
  children,
  submitLabel = "Salvar",
  resetOnSuccess = false,
  className = "",
}: {
  action: (state: ActionResult, form: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  submitLabel?: string;
  resetOnSuccess?: boolean;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      <div className="mt-4 flex items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary btn-sm">
          {pending ? "Salvando..." : submitLabel}
        </button>
        {state.error && <span key={state.error} className="fade-in text-sm text-danger">{state.error}</span>}
        {state.ok && !pending && <span className="pop badge text-ok">Salvo</span>}
      </div>
    </form>
  );
}
