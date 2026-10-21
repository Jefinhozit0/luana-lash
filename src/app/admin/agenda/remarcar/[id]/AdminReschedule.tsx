"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import SlotPicker from "@/components/SlotPicker";
import { adminReschedule } from "@/app/admin/actions";

export default function AdminReschedule({ id, serviceId }: { id: string; serviceId: string }) {
  const router = useRouter();
  const [slot, setSlot] = useState<{ date: string; time: string } | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  return (
    <>
      {error && <p className="mb-4 text-sm text-danger">{error}</p>}
      <SlotPicker serviceId={serviceId} ignoreId={id} value={slot} onChange={setSlot} />
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" className="btn btn-ghost" onClick={() => router.back()}>Voltar</button>
        <button
          type="button"
          disabled={!slot || pending}
          className="btn btn-primary"
          onClick={() =>
            start(async () => {
              const r = await adminReschedule(id, slot!.date, slot!.time);
              if (r.error) setError(r.error);
              else router.push(`/admin/agenda?d=${slot!.date}`);
            })
          }
        >
          {pending ? "Salvando..." : "Confirmar"}
        </button>
      </div>
    </>
  );
}
