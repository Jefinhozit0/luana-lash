import { notFound } from "next/navigation";
import { db } from "@/lib/supabase/admin";
import { fmtDateLong, timeKey } from "@/lib/format";
import { LashOrnament } from "@/components/Decor";
import Reschedule from "./Reschedule";

export default async function ReschedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ id }, { t }] = await Promise.all([params, searchParams]);
  const { data: a } = await db().from("appointments").select("*").eq("id", id).maybeSingle();
  if (!a || !t || a.manage_token !== t || !a.service_id) notFound();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <div className="mb-8 text-center">
        <p className="eyebrow rise">Remarcar</p>
        <h1 className="rise mt-3 font-serif text-4xl md:text-5xl" style={{ "--d": "100ms" } as React.CSSProperties}>
          <span className="text-metal shimmer">{a.service_name}</span>
        </h1>
        <LashOrnament className="mx-auto mt-3" width={130} />
        <p className="rise mt-2 text-muted" style={{ "--d": "200ms" } as React.CSSProperties}>
          Horário atual: <span className="capitalize">{fmtDateLong(a.starts_at)}</span> às {timeKey(a.starts_at)}
        </p>
      </div>
      <Reschedule id={a.id} token={t} serviceId={a.service_id} />
    </div>
  );
}
