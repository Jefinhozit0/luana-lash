import Image from "next/image";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import HeaderShell from "./HeaderShell";

const navLink =
  "relative hidden px-3 py-2 text-muted transition-colors hover:text-lilac-soft md:block " +
  "after:absolute after:inset-x-3 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-lilac after:transition-transform after:duration-300 hover:after:scale-x-100";

export default async function SiteHeader() {
  const user = await getSessionUser();
  return (
    <HeaderShell>
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="group flex items-center gap-3">
          <Image
            src="/logo.jpg"
            alt="Luana Ribeiro Lash Designer"
            width={44}
            height={44}
            className="rounded-full ring-1 ring-line transition duration-500 group-hover:rotate-[8deg] group-hover:ring-lilac/60"
          />
          <span className="hidden font-serif text-lg tracking-[0.2em] sm:block">
            <span className="text-metal">LUANA</span> <span className="text-lilac-metal">RIBEIRO</span>
          </span>
        </Link>
        <nav className="flex items-center gap-2 text-sm">
          <Link href="/#servicos" className={navLink}>Serviços</Link>
          <Link href="/#sobre" className={navLink}>Sobre</Link>
          <Link href="/#duvidas" className={navLink}>Dúvidas</Link>
          {user ? (
            <Link href={user.role === "admin" ? "/admin" : "/minha-conta"} className="btn btn-ghost btn-sm">
              {user.role === "admin" ? "Painel" : "Minha conta"}
            </Link>
          ) : (
            <Link href="/entrar" className="btn btn-ghost btn-sm">Entrar</Link>
          )}
          <Link href="/agendar" className="btn btn-primary btn-sm">Agendar</Link>
        </nav>
      </div>
    </HeaderShell>
  );
}
