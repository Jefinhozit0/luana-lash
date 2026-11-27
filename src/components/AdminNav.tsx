"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

const NAV = [
  { href: "/admin", label: "Início", icon: icon("M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z") },
  { href: "/admin/agenda", label: "Agenda", icon: icon("M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm3 8h2m4 0h2m-8 4h2") },
  { href: "/admin/clientes", label: "Clientes", icon: icon("M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1m6.5-9a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 19v-1a4 4 0 0 0-3-3.87M15.5 3.13a3.5 3.5 0 0 1 0 6.75") },
  { href: "/admin/servicos", label: "Serviços", icon: icon("M12 3c.4 4.1 3.9 7.6 8 8-4.1.4-7.6 3.9-8 8-.4-4.1-3.9-7.6-8-8 4.1-.4 7.6-3.9 8-8Z") },
  { href: "/admin/horarios", label: "Horários", icon: icon("M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z") },
  { href: "/admin/configuracoes", label: "Configurações", icon: icon("M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.2-1.3L14.4 3h-4l-.4 2.4a7.6 7.6 0 0 0-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.2 1.3l.4 2.4h4l.4-2.4a7.6 7.6 0 0 0 2.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3Z") },
  { href: "/admin/whatsapp", label: "WhatsApp", icon: icon("M20 11.5a8 8 0 0 1-12 7l-4 1 1-4a8 8 0 1 1 15-4ZM8.5 11.5h.01m3.49 0h.01m3.49 0h.01") },
];

export default function AdminNav() {
  const path = usePathname();
  const isActive = (href: string) => (href === "/admin" ? path === href : path.startsWith(href));

  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 text-sm md:flex-col md:overflow-visible md:pb-0">
      {NAV.map((n) => {
        const active = isActive(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            prefetch={n.href === "/admin/whatsapp" ? false : undefined}
            className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 whitespace-nowrap transition-all duration-300 ${
              active
                ? "bg-gradient-to-r from-lilac/15 to-transparent text-lilac-soft"
                : "text-muted hover:bg-surface-2 hover:text-silver md:hover:translate-x-1"
            }`}
          >
            {/* Indicador da página atual */}
            <span
              className={`absolute top-1/2 left-0 hidden h-5 w-[3px] -translate-y-1/2 rounded-full bg-lilac shadow-[0_0_10px_rgba(184,156,224,0.9)] transition-transform duration-300 md:block ${
                active ? "scale-y-100" : "scale-y-0"
              }`}
            />
            <span className={active ? "text-lilac" : "transition-colors group-hover:text-lilac"}>{n.icon}</span>
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
