// Elementos decorativos inspirados na logo: faíscas, arco orbital e leque de cílios.

/** Estrela de 4 pontas, como o brilho no arco da logo. */
export function Sparkle({ size = 14, className = "", style }: { size?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={style} aria-hidden>
      <path d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0Z" fill="currentColor" />
    </svg>
  );
}

// Posições fixas (não aleatórias) para não divergir entre servidor e navegador
const STARS = [
  { x: 8, y: 18, s: 10, d: 0, t: 3.2 }, { x: 22, y: 72, s: 7, d: 900, t: 4.1 },
  { x: 38, y: 12, s: 6, d: 1700, t: 3.6 }, { x: 52, y: 88, s: 9, d: 400, t: 4.8 },
  { x: 64, y: 8, s: 12, d: 1200, t: 3.9 }, { x: 78, y: 64, s: 7, d: 2100, t: 3.3 },
  { x: 90, y: 24, s: 10, d: 600, t: 4.4 }, { x: 95, y: 82, s: 6, d: 1500, t: 3.7 },
  { x: 4, y: 52, s: 6, d: 2500, t: 4.2 }, { x: 46, y: 40, s: 5, d: 3000, t: 5 },
];

export function Sparkles({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden>
      {STARS.map((s, i) => (
        <Sparkle
          key={i}
          size={s.s}
          className="twinkle absolute text-lilac-soft"
          style={{ left: `${s.x}%`, top: `${s.y}%`, "--d": `${s.d}ms`, "--t": `${s.t}s` } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

/** Arco prata→lilás girando em volta da logo, com a faísca na ponta. */
export function Orbit({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden>
      <svg viewBox="0 0 200 200" className="spin-slow h-full w-full">
        <defs>
          <linearGradient id="orbit" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#e4e2e8" stopOpacity="0" />
            <stop offset=".45" stopColor="#e4e2e8" stopOpacity=".7" />
            <stop offset="1" stopColor="#b89ce0" />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r="96" fill="none" stroke="url(#orbit)" strokeWidth=".6" strokeDasharray="420 200" strokeLinecap="round" />
        <circle cx="100" cy="100" r="88" fill="none" stroke="#b89ce0" strokeOpacity=".15" strokeWidth=".4" strokeDasharray="1 5" />
      </svg>
      <div className="spin-slow absolute inset-0">
        <Sparkle size={18} className="twinkle absolute top-[3%] right-[22%] text-white" />
      </div>
    </div>
  );
}

/** Leque de cílios (como embaixo do "LASH DESIGNER" da logo), desenhado com animação. */
export function LashOrnament({ className = "", width = 180 }: { className?: string; width?: number }) {
  // Fios saindo de uma curva, mais longos no centro de cada lado
  const lashes = Array.from({ length: 13 }, (_, i) => {
    const t = (i - 6) / 6; // -1..1
    const baseX = 100 + t * 70;
    const baseY = 18 + (1 - t * t) * 9; // acompanha a curva da pálpebra abaixo
    const len = 18 - Math.abs(t) * 7;
    const angle = (t * 55 + 90) * (Math.PI / 180);
    return { x1: baseX, y1: baseY, x2: baseX - Math.cos(angle) * len * 1.3, y2: baseY + Math.sin(angle) * len };
  });
  return (
    <svg viewBox="0 0 200 50" width={width} className={className} aria-hidden>
      <path d="M95 8c-2-3-6-3-6 1 0 3 6 6 6 6s6-3 6-6c0-4-4-4-6-1Z" fill="#b89ce0" className="fade-in" style={{ "--d": "1200ms" } as React.CSSProperties} />
      <path
        d="M30 18 Q100 36 170 18"
        fill="none"
        stroke="#b89ce0"
        strokeWidth="1.2"
        className="draw"
        style={{ "--len": 160 } as React.CSSProperties}
      />
      {lashes.map((l, i) => (
        <line
          key={i}
          {...l}
          stroke="#b89ce0"
          strokeOpacity=".8"
          strokeWidth=".8"
          strokeLinecap="round"
          className="draw"
          style={{ "--len": 30, "--d": `${600 + i * 50}ms` } as React.CSSProperties}
        />
      ))}
    </svg>
  );
}

/** Título de seção padrão: sobrancelha + título metálico + ornamento. */
export function SectionTitle({ eyebrow, title, className = "" }: { eyebrow: string; title: React.ReactNode; className?: string }) {
  return (
    <div className={`text-center ${className}`}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 font-serif text-4xl md:text-6xl">
        <span className="text-metal">{title}</span>
      </h2>
      <LashOrnament className="mx-auto mt-3" width={140} />
    </div>
  );
}
