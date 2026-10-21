"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function PixPayment({
  id,
  token,
  amount,
  qrCode,
  qrBase64,
  expiresAt,
}: {
  id: string;
  token: string;
  amount: string;
  qrCode: string;
  qrBase64: string | null;
  expiresAt: string | null;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [left, setLeft] = useState<number | null>(null);

  // Verifica o pagamento a cada 5s e atualiza a página quando confirmar/expirar
  useEffect(() => {
    const poll = setInterval(async () => {
      const res = await fetch(`/api/bookings/${id}?t=${token}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (data?.status && data.status !== "pending_payment") {
        clearInterval(poll);
        router.refresh();
      }
    }, 5000);
    return () => clearInterval(poll);
  }, [id, token, router]);

  useEffect(() => {
    if (!expiresAt) return;
    const tick = () => setLeft(Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [expiresAt]);

  async function copy() {
    await navigator.clipboard.writeText(qrCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <div className="flex flex-col items-center text-center">
      <p className="font-serif text-2xl text-lilac-soft">Pague o sinal de {amount} via Pix</p>
      <p className="mt-1 text-sm text-muted">O horário fica reservado enquanto o código estiver válido.</p>
      {left !== null && (
        <p className="mt-3 font-mono text-lg text-warn">
          {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}
        </p>
      )}
      {qrBase64 && (
        <div className="zoom-in relative mt-5 rounded-2xl p-[2px] shadow-[0_0_50px_-10px_rgba(184,156,224,0.8)]" style={{ background: "conic-gradient(from 0deg, #e4e2e8, #b89ce0, #8e6cc4, #e4e2e8)" }}>
          <div className="relative overflow-hidden rounded-[14px] bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`data:image/png;base64,${qrBase64}`} alt="QR Code Pix" className="h-56 w-56" />
            {/* Linha de leitura passando pelo QR */}
            <span className="pointer-events-none absolute inset-x-2 top-2 h-8 bg-gradient-to-b from-lilac/0 via-lilac/40 to-lilac/0 [animation:qr-scan_2.6s_ease-in-out_infinite]" />
          </div>
        </div>
      )}
      <button type="button" onClick={copy} className="btn btn-primary mt-5">
        {copied ? "Código copiado ✓" : "Copiar Pix copia e cola"}
      </button>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted">
        <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-lilac" />
        Aguardando pagamento — a confirmação é automática.
      </p>
    </div>
  );
}
