import Image from "next/image";
import Link from "next/link";
import AdminNav from "@/components/AdminNav";
import PointerGlow from "@/components/PointerGlow";
import { requireAdmin } from "@/lib/auth";
import PushNotifications from "@/components/PushNotifications";
import { pushPublicKey } from "@/lib/push";
import { signOut } from "@/app/(site)/auth-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Painel · Luana Ribeiro" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  return (
    <div className="relative min-h-dvh md:grid md:grid-cols-[240px_1fr]">
      <PointerGlow />
      {/* Brilho de fundo do painel */}
      <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden>
        <div className="pulse-glow absolute -top-40 right-0 h-[480px] w-[480px] rounded-full bg-lilac-deep/15 orb" />
        <div className="absolute bottom-0 left-1/3 h-[300px] w-[300px] rounded-full bg-lilac/5 orb" />
      </div>

      <aside className="sticky top-0 z-20 border-b border-line bg-surface/80 md:flex md:h-dvh md:flex-col md:border-r md:border-b-0">
        <Link href="/admin" className="group flex items-center gap-3 p-4 md:p-5">
          <div className="relative">
            <span className="pulse-glow absolute inset-0 rounded-full bg-lilac/30 orb" aria-hidden />
            <Image src="/logo.jpg" alt="" width={44} height={44} className="relative rounded-full ring-1 ring-lilac/30 transition duration-500 group-hover:rotate-[8deg]" />
          </div>
          <div className="leading-tight">
            <p className="font-serif text-lg tracking-[0.15em]"><span className="text-metal">LUANA RIBEIRO</span></p>
            <p className="text-[0.6rem] tracking-[0.35em] text-lilac uppercase">Painel</p>
          </div>
        </Link>
        <div className="mx-5 mb-3 hidden h-px bg-gradient-to-r from-transparent via-line to-transparent md:block" />

        <AdminNav />

        <div className="mt-auto hidden space-y-1 p-3 text-sm md:block">
          <div className="mx-2 mb-3 h-px bg-gradient-to-r from-transparent via-line to-transparent" />
          <p className="truncate px-3 pb-2 text-xs text-muted">{user.email}</p>
          <Link href="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-muted transition hover:bg-surface-2 hover:text-lilac-soft">
            <span aria-hidden>↗</span> Ver site
          </Link>
          <form action={signOut}>
            <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-muted transition hover:bg-danger/10 hover:text-danger">
              <span aria-hidden>⎋</span> Sair
            </button>
          </form>
        </div>
        {/* Atalhos no celular */}
        <div className="flex gap-1 px-3 pb-3 text-xs md:hidden">
          <Link href="/" className="btn btn-ghost btn-sm">Ver site</Link>
          <form action={signOut}><button className="btn btn-ghost btn-sm">Sair</button></form>
        </div>
      </aside>

      <main className="min-w-0 p-4 md:p-10">
        <PushNotifications publicKey={pushPublicKey()} />
        {children}
      </main>
    </div>
  );
}
