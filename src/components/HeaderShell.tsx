"use client";

import { useEffect, useState } from "react";

/** Cabeçalho transparente no topo; ganha fundo e borda ao rolar. */
export default function HeaderShell({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header data-scrolled={scrolled} className="header-shell sticky top-0 z-30 border-b">
      {children}
    </header>
  );
}
