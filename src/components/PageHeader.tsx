/** Cabeçalho padrão das telas do painel e da área da cliente. */
export default function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow rise flex items-center gap-3">
          <span className="h-px w-8 bg-gradient-to-r from-transparent to-lilac" />
          {eyebrow}
        </p>
        <h1 className="rise mt-2 font-serif text-4xl capitalize md:text-5xl" style={{ "--d": "80ms" } as React.CSSProperties}>
          <span className="text-metal shimmer">{title}</span>
        </h1>
        {subtitle && (
          <p className="rise mt-2 text-sm text-muted" style={{ "--d": "160ms" } as React.CSSProperties}>{subtitle}</p>
        )}
      </div>
      {actions && <div className="rise flex flex-wrap items-center gap-2" style={{ "--d": "200ms" } as React.CSSProperties}>{actions}</div>}
    </div>
  );
}
