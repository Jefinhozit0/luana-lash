"use client";

import { useEffect } from "react";

/** Um único listener global que move o halo dos cartões `.spot` junto com o cursor. */
export default function PointerGlow() {
  useEffect(() => {
    // Só no desktop (no celular não há cursor) e no máximo uma atualização por quadro
    if (!window.matchMedia("(hover: hover)").matches) return;
    let frame = 0;
    let last: PointerEvent | null = null;
    const update = () => {
      frame = 0;
      const e = last;
      const card = (e?.target as HTMLElement | null)?.closest?.(".spot") as HTMLElement | null;
      if (!e || !card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    const onMove = (e: PointerEvent) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
