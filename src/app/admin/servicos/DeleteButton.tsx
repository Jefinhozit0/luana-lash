"use client";

import { useTransition } from "react";
import { deleteService } from "../actions";

export default function DeleteButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="text-sm text-muted hover:text-danger"
      onClick={() =>
        confirm("Excluir este serviço? Se já tiver atendimentos, ele será apenas ocultado.") &&
        start(async () => {
          await deleteService(id);
        })
      }
    >
      {pending ? "Excluindo..." : "Excluir serviço"}
    </button>
  );
}
