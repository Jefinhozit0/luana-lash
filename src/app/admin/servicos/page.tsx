import ActionForm from "@/components/ActionForm";
import PageHeader from "@/components/PageHeader";
import { getServices } from "@/lib/data";
import type { Service } from "@/lib/types";
import { saveService } from "../actions";
import DeleteButton from "./DeleteButton";

function ServiceFields({ s }: { s?: Service }) {
  return (
    <div className="grid gap-3 md:grid-cols-6">
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="md:col-span-2"><label className="label">Nome</label><input name="name" required defaultValue={s?.name} className="input" /></div>
      <div className="md:col-span-2"><label className="label">Categoria</label><input name="category" defaultValue={s?.category ?? "Extensão"} className="input" list="categorias" /></div>
      <div><label className="label">Preço (R$)</label><input name="price" required defaultValue={s ? (s.price_cents / 100).toFixed(2).replace(".", ",") : ""} className="input" /></div>
      <div><label className="label">Duração (min)</label><input name="duration_min" type="number" min={5} step={5} required defaultValue={s?.duration_min ?? 120} className="input" /></div>
      <div className="md:col-span-4"><label className="label">Descrição</label><input name="description" defaultValue={s?.description ?? ""} className="input" /></div>
      <div><label className="label">Lembrete manutenção (dias)</label><input name="maintenance_days" type="number" min={1} defaultValue={s?.maintenance_days ?? ""} className="input" /></div>
      <div><label className="label">Ordem</label><input name="sort_order" type="number" defaultValue={s?.sort_order ?? 0} className="input" /></div>
      <label className="flex items-center gap-2 text-sm text-muted md:col-span-6">
        <input type="checkbox" name="active" defaultChecked={s?.active ?? true} className="accent-[#b89ce0]" /> Visível no site
      </label>
    </div>
  );
}

export default async function ServicesPage() {
  const services = await getServices(false);
  const categories = [...new Set(services.map((s) => s.category))];
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="Catálogo"
        title="Serviços"
        subtitle={`${services.filter((s) => s.active).length} visíveis no site · ${categories.length} categorias`}
      />
      <datalist id="categorias">{categories.map((c) => <option key={c} value={c} />)}</datalist>

      <details className="panel card card-glow rise mb-8 p-5" style={{ "--d": "200ms" } as React.CSSProperties}>
        <summary className="cursor-pointer font-serif text-xl text-lilac-soft">Novo serviço</summary>
        <ActionForm action={saveService} resetOnSuccess className="mt-5"><ServiceFields /></ActionForm>
      </details>

      <div className="stagger space-y-3">
        {services.map((s) => (
          <details key={s.id} className={`panel card group p-5 transition hover:border-lilac/40 ${s.active ? "" : "opacity-55"}`}>
            <summary className="cursor-pointer flex-wrap justify-between">
              <span className="flex-1 font-serif text-xl transition group-hover:text-lilac-soft">
                {s.name} {!s.active && <span className="badge ml-2 align-middle text-muted">oculto</span>}
              </span>
              <span className="flex items-center gap-3 text-sm text-muted">
                <span className="hidden sm:inline">{s.category}</span>
                <span className="text-line">•</span>
                {s.duration_min} min
                <span className="font-serif text-xl text-lilac">R$ {(s.price_cents / 100).toFixed(2).replace(".", ",")}</span>
              </span>
            </summary>
            <ActionForm action={saveService} className="mt-4"><ServiceFields s={s} /></ActionForm>
            <div className="mt-3 text-right"><DeleteButton id={s.id} /></div>
          </details>
        ))}
      </div>
    </div>
  );
}
