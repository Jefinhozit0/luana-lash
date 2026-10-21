import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import { db } from "@/lib/supabase/admin";
import { fmtDateLong, timeKey } from "@/lib/format";
import AdminReschedule from "./AdminReschedule";

export default async function AdminReschedulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data: a } = await db().from("appointments").select("*, customers(name)").eq("id", id).maybeSingle();
  if (!a || !a.service_id) notFound();
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="Remarcar"
        title={a.customers.name}
        subtitle={
          <>
            {a.service_name} · atual: <span className="capitalize">{fmtDateLong(a.starts_at)}</span> às {timeKey(a.starts_at)}
          </>
        }
      />
      <div className="rise" style={{ "--d": "250ms" } as React.CSSProperties}>
        <AdminReschedule id={a.id} serviceId={a.service_id} />
      </div>
    </div>
  );
}
