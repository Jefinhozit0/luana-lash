import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { db } from "@/lib/supabase/admin";
import { fmtDateShort, fmtMoney, fmtPhone } from "@/lib/format";

type Row = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  appointments: { starts_at: string; status: string; price_cents: number }[];
};

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  let query = db().from("customers").select("id, name, phone, email, appointments(starts_at, status, price_cents)").order("name").limit(300);
  const term = q.trim().replace(/[,()%]/g, "");
  if (term) {
    const digits = term.replace(/\D/g, "");
    query = query.or(digits.length >= 4 ? `name.ilike.%${term}%,phone.ilike.%${digits}%` : `name.ilike.%${term}%`);
  }
  const { data } = await query;
  const rows = ((data ?? []) as Row[]).map((c) => {
    const done = c.appointments.filter((a) => a.status === "completed");
    const last = done.map((a) => a.starts_at).sort().at(-1);
    return { ...c, visits: done.length, spent: done.reduce((s, a) => s + a.price_cents, 0), last };
  });

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Relacionamento" title="Clientes" subtitle={`${rows.length} cliente(s)${term ? ` para “${term}”` : ""}`} />
      <form className="rise relative mb-6 flex gap-2" style={{ "--d": "200ms" } as React.CSSProperties}>
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
        </svg>
        <input name="q" defaultValue={q} placeholder="Buscar por nome ou telefone" className="input !pl-10" />
        <button className="btn btn-primary btn-sm">Buscar</button>
      </form>
      <div className="card rise overflow-x-auto" style={{ "--d": "280ms" } as React.CSSProperties}>
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-[0.68rem] tracking-[0.15em] text-muted uppercase">
            <tr className="border-b border-line">
              <th className="p-4">Nome</th><th>WhatsApp</th><th>Atendimentos</th><th>Último</th><th className="pr-4 text-right">Total gasto</th>
            </tr>
          </thead>
          <tbody className="stagger">
            {rows.map((c) => (
              <tr key={c.id} className="group border-b border-line/50 transition-colors hover:bg-lilac/[0.04]">
                <td className="p-3 pl-4">
                  <Link href={`/admin/clientes/${c.id}`} className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-lilac/30 bg-gradient-to-br from-lilac/20 to-transparent font-serif text-base text-lilac-soft transition group-hover:shadow-[0_0_14px_-2px_rgba(184,156,224,0.7)]">
                      {c.name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
                    </span>
                    <span className="transition group-hover:text-lilac-soft">{c.name}</span>
                  </Link>
                </td>
                <td className="text-muted">{fmtPhone(c.phone)}</td>
                <td>{c.visits}</td>
                <td className="text-muted">{c.last ? fmtDateShort(c.last) : "—"}</td>
                <td className="pr-4 text-right font-serif text-lg text-lilac">{fmtMoney(c.spent)}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted">Nenhuma cliente encontrada.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
