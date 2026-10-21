import Image from "next/image";
import Link from "next/link";
import { LashOrnament, Orbit, Sparkles } from "@/components/Decor";

export default function NotFound() {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4">
      <div className="pulse-glow pointer-events-none absolute top-1/2 left-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-lilac-deep/20 orb" aria-hidden />
      <Sparkles />
      <div className="relative text-center">
        <div className="relative mx-auto h-28 w-28">
          <div className="absolute -inset-5"><Orbit className="zoom-in" /></div>
          <Image src="/logo.jpg" alt="" width={112} height={112} className="zoom-in logo-blend float relative rounded-full" />
        </div>
        <p className="rise mt-10 font-serif text-8xl leading-none" style={{ "--d": "150ms" } as React.CSSProperties}>
          <span className="text-lilac-metal shimmer">404</span>
        </p>
        <h1 className="rise mt-3 font-serif text-3xl" style={{ "--d": "250ms" } as React.CSSProperties}>
          <span className="text-metal">Página não encontrada</span>
        </h1>
        <LashOrnament className="mx-auto mt-3" width={130} />
        <p className="rise mt-3 text-muted" style={{ "--d": "350ms" } as React.CSSProperties}>O link pode ter expirado ou estar incorreto.</p>
        <div className="rise mt-8 flex flex-wrap justify-center gap-3" style={{ "--d": "450ms" } as React.CSSProperties}>
          <Link href="/" className="btn btn-ghost">Início</Link>
          <Link href="/agendar" className="btn btn-primary">Agendar horário</Link>
        </div>
      </div>
    </div>
  );
}
