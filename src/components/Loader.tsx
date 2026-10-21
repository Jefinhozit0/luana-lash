import Image from "next/image";
import { Orbit } from "./Decor";

/** Carregamento: logo com o arco girando rápido. */
export default function Loader({ label = "Carregando" }: { label?: string }) {
  return (
    <div className="fade-in flex min-h-[60vh] flex-col items-center justify-center gap-6">
      <div className="relative h-24 w-24">
        <div className="absolute -inset-4 [&_.spin-slow]:[animation-duration:2.4s]"><Orbit /></div>
        <span className="pulse-glow absolute inset-2 rounded-full bg-lilac-deep/40 orb" />
        <Image src="/logo.jpg" alt="" width={96} height={96} className="logo-blend relative rounded-full" />
      </div>
      <p className="eyebrow animate-pulse">{label}</p>
    </div>
  );
}
