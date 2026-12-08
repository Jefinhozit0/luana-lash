import { notFound } from "next/navigation";
import ActionForm from "@/components/ActionForm";
import { db } from "@/lib/supabase/admin";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { fmtDateShort, fmtDateTime, fmtMoney, fmtPhone, waLink } from "@/lib/format";
import { STATUS_LABEL, type Appointment, type Customer } from "@/lib/types";
import { saveCustomer } from "../../actions";
import { requireAdmin } from "@/lib/auth";
import LashMapForm from "./LashMapForm";
import { lashMapSchema } from "./lash-map";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const database = db();
  const [{ data }, lashMap] = await Promise.all([
    database.from("customers").select("*, appointments(*)").eq("id", id).maybeSingle(),
    database.from("customer_lash_maps").select("mapping").eq("customer_id", id).maybeSingle(),
  ]);
  if (!data) notFound();
  const parsedMap = lashMapSchema.safeParse(lashMap.data?.mapping);
  const c = data as Customer & { appointments: Appointment[] };
  const appts = [...c.appointments].sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const done = appts.filter((a) => a.status === "completed");
  const noShows = appts.filter((a) => a.status === "no_show").length;

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/admin/clientes" className="group mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-lilac">
        <span className="transition group-hover:-translate-x-1">←</span> Clientes
      </Link>
      <PageHeader
        eyebrow={`Cliente desde ${fmtDateShort(c.created_at)}`}
        title={c.name}
        subtitle={fmtPhone(c.phone)}
        actions={
          <>
            <a href={waLink(c.phone, `Oi, ${c.name.split(" ")[0]}! `)} target="_blank" className="btn btn-ghost btn-sm hover:!border-ok hover:!text-ok">WhatsApp</a>
            <Link href={`/admin/agenda?novo=1`} className="btn btn-primary btn-sm">+ Agendar</Link>
          </>
        }
      />

      <div className="stagger mb-8 grid grid-cols-3 gap-3 md:gap-4">
        {[
          { label: "Atendimentos", value: String(done.length) },
          { label: "Total gasto", value: fmtMoney(done.reduce((s, a) => s + a.price_cents, 0)) },
          { label: "Faltas", value: String(noShows) },
        ].map((s, i) => (
          <div key={s.label} className={`card spot p-4 md:p-5 ${i === 1 ? "card-glow" : ""}`}>
            <p className="text-[0.65rem] tracking-[0.2em] text-muted uppercase">{s.label}</p>
            <p className={`mt-2 font-serif text-2xl md:text-4xl ${i === 1 ? "text-lilac-metal" : "text-metal"}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <section className="card rise mb-6 p-5 md:p-6" style={{ "--d": "300ms" } as React.CSSProperties}>
        <h2 className="mb-4 font-serif text-2xl"><span className="text-metal">Ficha técnica</span></h2>
        <ActionForm action={saveCustomer}>
          <input type="hidden" name="id" value={c.id} />
          <div className="grid gap-3 md:grid-cols-3">
            <div><label className="label">Nome</label><input name="name" required defaultValue={c.name} className="input" /></div>
            <div><label className="label">WhatsApp</label><input name="phone" required defaultValue={fmtPhone(c.phone)} className="input" /></div>
            <div><label className="label">E-mail</label><input name="email" type="email" defaultValue={c.email ?? ""} className="input" /></div>
            <div className="md:col-span-3">
              <label className="label">Anotações (alergias, mapping, curvatura, espessura, cola...)</label>
              <textarea name="notes" rows={4} defaultValue={c.notes ?? ""} className="input" placeholder="Ex.: Volume russo, curvatura D, 0.07, mapping gatinho 9-12mm. Sensível à cola X." />
            </div>
          </div>
        </ActionForm>
      </section>

      <section aria-labelledby="lash-map-title" className="card mb-6 p-5 md:p-6">
        <h2 id="lash-map-title" className="mb-3 font-serif text-2xl">Mapa de cílios</h2>
        {lashMap.error || (lashMap.data && !parsedMap.success) ? (
          <p className="text-sm text-danger">Não foi possível carregar o mapa. Atualize a página para tentar novamente.</p>
        ) : (
          <LashMapForm key={c.id} customerId={c.id} initialMap={parsedMap.data} />
        )}
      </section>

      <section className="card rise p-5 md:p-6" style={{ "--d": "400ms" } as React.CSSProperties}>
        <h2 className="mb-4 font-serif text-2xl"><span className="text-metal">Histórico</span></h2>
        <div className="relative space-y-1 border-l border-line/80 pl-5 text-sm">
          {appts.map((a) => (
            <div key={a.id} className="relative flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-2.5 transition hover:bg-lilac/[0.04]">
              <span className="absolute top-1/2 -left-[25px] h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-ink bg-lilac/70" />
              <span>{fmtDateTime(a.starts_at)} · {a.service_name}</span>
              <span className="flex items-center gap-3">
                <span className="text-muted">{fmtMoney(a.price_cents)}</span>
                <span className="badge text-muted">{STATUS_LABEL[a.status]}</span>
              </span>
            </div>
          ))}
          {appts.length === 0 && <p className="text-muted">Sem atendimentos.</p>}
        </div>
      </section>
    </div>
  );
}
