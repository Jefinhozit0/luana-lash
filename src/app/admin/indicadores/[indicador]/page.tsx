import Link from "next/link";
import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import { dashboardPeriod, getDashboardAppointments, newDashboardCustomers } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { fmtDateShort, fmtDateTime, fmtMoney, TZ } from "@/lib/format";
import { db } from "@/lib/supabase/admin";
import { STATUS_LABEL, type AppointmentWithCustomer } from "@/lib/types";

function AppointmentList({ items, empty }: { items: AppointmentWithCustomer[]; empty: string }) {
  if (!items.length) return <p className="card p-5 text-muted">{empty}</p>;

  return (
    <ul className="card divide-y divide-line">
      {items.map((a) => (
        <li key={a.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 p-4 md:p-5">
          <div className="min-w-0 wrap-break-word">
            <Link href={`/admin/clientes/${a.customer_id}`} className="text-lilac-soft hover:underline">{a.customers.name}</Link>
            <p className="text-sm text-muted">{a.service_name}</p>
          </div>
          <div className="text-sm">
            <p>{fmtDateTime(a.starts_at)}</p>
            <p className="text-muted">{STATUS_LABEL[a.status]} · {fmtMoney(a.price_cents)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

const customerPath = "/admin/indicadores/novas-clientes";
const pageSize = 50;

export default async function IndicatorPage({ params, searchParams }: {
  params: Promise<{ indicador: string }>;
  searchParams: Promise<{ pagina?: string }>;
}) {
  const { indicador } = await params;
  if (indicador !== "hoje" && indicador !== "marcados" && indicador !== "faturamento" && indicador !== "novas-clientes") notFound();

  await requireAdmin();
  const period = dashboardPeriod();
  await db().rpc("expire_pending_payments");
  const data = await getDashboardAppointments(period);
  const month = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, month: "long", year: "numeric" }).format(period.now);
  const back = <Link href="/admin" className="btn btn-ghost btn-sm">Voltar ao painel</Link>;

  if (indicador === "novas-clientes") {
    const requestedPage = Number((await searchParams).pagina ?? 1);
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 1_000_000 ? requestedPage : 1;
    const offset = (page - 1) * pageSize;
    const { data: customers, count, error } = await newDashboardCustomers(period)
      .order("created_at", { ascending: false }).order("id")
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    if (page > 1 && offset >= (count ?? 0)) notFound();

    return (
      <div className="mx-auto max-w-5xl">
        <PageHeader eyebrow={month} title="Novas clientes" subtitle={`${count ?? 0} cadastros neste mês`} actions={back} />
        {customers.length > 0 ? (
          <ul className="card divide-y divide-line">
            {customers.map((customer) => (
              <li key={customer.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-4 md:p-5">
                <Link href={`/admin/clientes/${customer.id}`} className="min-w-0 wrap-break-word text-lilac-soft hover:underline">{customer.name}</Link>
                <span className="text-sm text-muted">Cadastro em {fmtDateShort(customer.created_at)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="card p-5 text-muted">Nenhuma cliente cadastrada neste mês.</p>}
        {(page > 1 || offset + pageSize < (count ?? 0)) && (
          <nav aria-label="Páginas de novas clientes" className="mt-4 flex flex-wrap items-center gap-3">
            {page > 1 && <Link className="btn btn-ghost btn-sm" href={`${customerPath}?pagina=${page - 1}`}>Anterior</Link>}
            <span className="text-sm text-muted">Página {page}</span>
            {offset + pageSize < (count ?? 0) && <Link className="btn btn-ghost btn-sm" href={`${customerPath}?pagina=${page + 1}`}>Próxima</Link>}
          </nav>
        )}
        <section className="mt-8">
          <h2 className="mb-3 font-serif text-2xl">Faltas no mês ({data.absences.length})</h2>
          <AppointmentList items={data.absences} empty="Nenhuma falta registrada no mês até hoje." />
        </section>
      </div>
    );
  }

  const details = {
    hoje: {
      title: "Atendimentos de hoje",
      items: data.activeToday,
      empty: "Nenhum atendimento hoje.",
    },
    marcados: {
      title: "Marcados neste mês",
      items: data.scheduled,
      empty: "Nenhum atendimento futuro marcado para este mês.",
    },
    faturamento: {
      title: "Faturamento do mês",
      items: data.revenue,
      empty: "Nenhum atendimento confirmado ou concluído no mês até hoje.",
    },
  }[indicador];
  const count = details.items.length;
  const total = indicador === "faturamento"
    ? `${fmtMoney(details.items.reduce((sum, a) => sum + a.price_cents, 0))} em `
    : "";

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow={indicador === "hoje" ? fmtDateShort(period.now) : month}
        title={details.title}
        subtitle={`${total}${count} ${count === 1 ? "atendimento" : "atendimentos"}`}
        actions={back}
      />
      {indicador === "faturamento" && (
        <p className="mb-4 text-sm text-muted">Soma dos valores dos atendimentos confirmados e concluídos no mês até hoje.</p>
      )}
      <AppointmentList items={details.items} empty={details.empty} />
    </div>
  );
}
