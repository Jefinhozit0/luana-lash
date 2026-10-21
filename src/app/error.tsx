"use client";

import Link from "next/link";
import { Sparkle } from "@/components/Decor";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="card card-glow rise max-w-md p-10 text-center">
        <Sparkle size={30} className="twinkle mx-auto text-lilac" />
        <h1 className="mt-4 font-serif text-3xl"><span className="text-metal">Algo deu errado</span></h1>
        <p className="mt-2 text-sm text-muted">Tente novamente em instantes. Se continuar, fale com a gente pelo WhatsApp.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={reset} className="btn btn-primary">Tentar de novo</button>
          <Link href="/" className="btn btn-ghost">Início</Link>
        </div>
      </div>
    </div>
  );
}
