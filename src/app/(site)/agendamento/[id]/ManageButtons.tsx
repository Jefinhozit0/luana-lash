"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { cancelByToken } from "./actions";

export default function ManageButtons({ id, token }: { id: string; token: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  return (
    <>
      <Link href={`/agendamento/${id}/remarcar?t=${token}`} className="btn btn-ghost">Remarcar</Link>
      <button
        type="button"
        disabled={pending}
        className="btn btn-ghost hover:!border-danger hover:!text-danger"
        onClick={() => {
          if (!confirm("Tem certeza que deseja cancelar este horário?")) return;
          start(async () => {
            const r = await cancelByToken(id, token);
            if (r.error) setError(r.error);
          });
        }}
      >
        {pending ? "Cancelando..." : "Cancelar"}
      </button>
      {error && <p className="w-full text-sm text-danger">{error}</p>}
    </>
  );
}
