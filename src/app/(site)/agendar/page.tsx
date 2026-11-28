import { getSessionUser } from "@/lib/auth";
import { getServices, getSettings } from "@/lib/data";
import { db } from "@/lib/supabase/admin";
import { depositFor, fmtPhone } from "@/lib/format";
import { LashOrnament } from "@/components/Decor";
import BookingWizard from "./BookingWizard";

export const metadata = { title: "Agendar · Luana Ribeiro Lash Designer" };

export default async function AgendarPage({ searchParams }: { searchParams: Promise<{ servico?: string; dia?: string }> }) {
  const [{ servico, dia }, services, settings, user] = await Promise.all([
    searchParams,
    getServices(),
    getSettings(),
    getSessionUser(),
  ]);

  // Pré-preenche com os dados da cliente logada
  let prefill = { name: "", phone: "", email: "" };
  if (user) {
    const { data: customer } = await db().from("customers").select("name, phone, email").eq("user_id", user.id).maybeSingle();
    prefill = {
      name: customer?.name ?? user.full_name,
      phone: fmtPhone(customer?.phone ?? user.phone),
      email: customer?.email ?? user.email,
    };
  }

  return (
    <div className="glow">
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="mb-10 text-center">
          <p className="eyebrow rise">Agendamento online</p>
          <h1 className="rise mt-3 font-serif text-4xl md:text-6xl" style={{ "--d": "100ms" } as React.CSSProperties}>
            <span className="text-metal shimmer">Reserve seu horário</span>
          </h1>
          <LashOrnament className="mx-auto mt-3" width={140} />
        </div>
        <BookingWizard
          services={services.map((s) => ({
            ...s,
            deposit_cents: depositFor(s.price_cents, settings.deposit_type, settings.deposit_value),
          }))}
          initialServiceId={services.some((s) => s.id === servico) ? servico! : null}
          initialDate={/^\d{4}-\d{2}-\d{2}$/.test(dia ?? "") ? dia : undefined}
          prefill={prefill}
          policies={settings.policies}
        />
      </div>
    </div>
  );
}
