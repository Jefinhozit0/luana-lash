"use client";

import { useTransition } from "react";
import { deleteTimeOff } from "../actions";

export default function RemoveTimeOff({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="text-muted hover:text-danger"
      onClick={() => start(async () => { await deleteTimeOff(id); })}
    >
      {pending ? "..." : "Remover"}
    </button>
  );
}
