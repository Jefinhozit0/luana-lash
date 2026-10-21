import { getSettings } from "@/lib/data";
import { LashOrnament } from "./Decor";
import { waLink } from "@/lib/format";

export default async function SiteFooter() {
  const s = await getSettings();
  return (
    <footer className="mt-24 border-t border-line/60">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-10 text-center text-sm text-muted">
        <p className="font-serif text-2xl tracking-[0.3em] md:text-3xl">
          <span className="text-metal">LUANA</span> <span className="text-lilac-metal">RIBEIRO</span>
        </p>
        <div className="divider w-full max-w-xs"><span className="eyebrow">Lash Designer</span></div>
        <LashOrnament width={130} />
        <div className="flex flex-wrap justify-center gap-4">
          {s.whatsapp && <a href={waLink(s.whatsapp, "Olá, Luana!")} className="hover:text-lilac-soft">WhatsApp</a>}
          {s.instagram && (
            <a href={`https://instagram.com/${s.instagram.replace("@", "")}`} className="hover:text-lilac-soft">
              Instagram {s.instagram.startsWith("@") ? s.instagram : `@${s.instagram}`}
            </a>
          )}
        </div>
        {s.address && <p>{s.address}</p>}
        <p className="text-xs text-muted/60">© {new Date().getFullYear()} Luana Ribeiro Lash Designer</p>
      </div>
    </footer>
  );
}
