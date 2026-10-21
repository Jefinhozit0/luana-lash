import Image from "next/image";
import { LashOrnament, Orbit, Sparkles } from "./Decor";

/** Moldura das telas de login/cadastro/senha. */
export default function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="pulse-glow absolute top-0 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-lilac-deep/20 orb" />
      </div>
      <Sparkles />
      <div className="relative mx-auto max-w-md px-4 py-14 md:py-20">
        <div className="relative z-10 mx-auto -mb-10 h-24 w-24">
          <div className="absolute -inset-4"><Orbit className="zoom-in" /></div>
          <Image src="/logo.jpg" alt="" width={96} height={96} className="zoom-in logo-blend relative rounded-full" />
        </div>
        <div className="card card-glow rise relative p-8 pt-14 md:p-10 md:pt-16" style={{ "--d": "150ms" } as React.CSSProperties}>
          <p className="eyebrow text-center">{eyebrow}</p>
          <h1 className="mt-3 text-center font-serif text-4xl"><span className="text-metal shimmer">{title}</span></h1>
          <LashOrnament className="mx-auto mt-2" width={110} />
          {subtitle && <p className="mt-3 text-center text-sm text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6 border-t border-line/70 pt-5 text-sm">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
