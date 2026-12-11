"use client";

import { useEffect, useState } from "react";
import { hasPushSubscription, removePushSubscription, subscribeToPush } from "@/app/push-actions";

export default function PushNotifications({ publicKey }: { publicKey?: string }) {
  if (!publicKey) return null;
  return <PushControl publicKey={publicKey} />;
}

function PushControl({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<"loading" | "off" | "on" | "denied" | "unsupported">("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
        if (mounted) setState("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        if (mounted) setState("denied");
        return;
      }
      try {
        await navigator.serviceWorker.register("/push-sw.js");
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        const active = subscription && await hasPushSubscription(subscription.endpoint);
        if (mounted) setState(active ? "on" : "off");
      } catch {
        if (mounted) {
          setState("off");
          setMessage("Não foi possível consultar as notificações.");
        }
      }
    }
    void load();
    return () => { mounted = false; };
  }, []);

  async function toggle() {
    setBusy(true);
    setMessage("");
    try {
      if (state === "off" && await Notification.requestPermission() !== "granted") {
        if (Notification.permission === "denied") setState("denied");
        return;
      }
      await navigator.serviceWorker.register("/push-sw.js");
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      if (state === "on") {
        if (existing) {
          await removePushSubscription(existing.endpoint);
          await existing.unsubscribe();
        }
        setState("off");
      } else {
        const subscription = existing ?? await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: publicKey,
        });
        await subscribeToPush(subscription.toJSON());
        setState("on");
      }
    } catch {
      setMessage("Não foi possível atualizar as notificações. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return null;
  return (
    <div className="mb-4 space-y-2">
      <h2 className="text-sm font-medium">Notificações neste dispositivo</h2>
      {state === "unsupported" ? (
        <p className="text-sm text-muted">No iPhone ou iPad, adicione o site à Tela de Início e abra pelo ícone. Em outros aparelhos, use um navegador com suporte a notificações.</p>
      ) : state === "denied" ? (
        <p className="text-sm text-muted">Para receber avisos, libere as notificações nos ajustes do dispositivo ou do navegador.</p>
      ) : (
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={toggle}>
          {busy ? "Salvando…" : state === "on" ? "Desativar notificações" : "Ativar notificações"}
        </button>
      )}
      <p role="status" className="text-sm text-muted">{message}</p>
    </div>
  );
}
