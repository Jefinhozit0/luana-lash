"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import SlotPicker from "@/components/SlotPicker";
import { rescheduleByToken } from "../actions";

export default function Reschedule({ id, token, serviceId }: { id: string; token: string; serviceId: string }) {
  const router = useRouter();
  const [slot, setSlot] = useState<{ date: string; time: string } | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  return (
    <>
      {error && <p className="mb-4 rounded-lg border border-danger/40 bg-danger/10 p-3 text-center text-sm text-danger">{error}</p>}
      <SlotPicker serviceId={serviceId} ignoreId={id} value={slot} onChange={setSlot} />
      <div className="mt-6 flex justify-end">
        <button
          type="button"
          disabled={!slot || pending}
          className="btn btn-primary"
          onClick={() =>
            start(async () => {
              const r = await rescheduleByToken(id, token, slot!.date, slot!.time);
              if (r.error) setError(r.error);
              else router.push(`/agendamento/${id}?t=${token}`);
            })
          }
        >
          {pending ? "Salvando..." : "Confirmar novo horário"}
        </button>
      </div>
    </>
  );
}
