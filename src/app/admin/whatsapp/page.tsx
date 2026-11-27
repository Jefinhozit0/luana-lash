import Image from "next/image";
import { z } from "zod";
import AuthForm from "@/components/AuthForm";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { requestPhonePairing } from "./actions";
import RefreshStatus from "./refresh-status";

const statusSchema = z.object({
  status: z.enum(["offline", "waiting", "code", "code_error", "paired", "active"]),
  expiresAt: z.number(),
  image: z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/).optional(),
  code: z.string().regex(/^[A-Z0-9]{8}$/).optional(),
});

const details = {
  offline: ["Desconectado", "Inicie a rotina de WhatsApp no computador que vai enviar os lembretes."],
  waiting: ["Aguardando pareamento", "No celular, abra WhatsApp → Dispositivos conectados → Conectar um dispositivo e escaneie o código."],
  code: ["Código de pareamento", "Copie ou anote o código. No WhatsApp, abra Dispositivos conectados → Conectar um dispositivo → Conectar com número de telefone e digite o código."],
  code_error: ["Código indisponível", "Confira o número do WhatsApp e solicite outro código, ou use o QR Code."],
  paired: ["Conectado", "O número está vinculado. Os lembretes aguardam a ativação da rotina de envio."],
  active: ["Conectado · Lembretes ativos", "A rotina verifica os atendimentos confirmados e envia o lembrete na véspera."],
};

async function readStatus() {
  const { data, error } = await db().storage.from("whatsapp-pairing").download("status.json", {}, { cache: "no-store" });
  if (error) return null;
  try {
    const result = statusSchema.safeParse(JSON.parse(await data.text()));
    return result.success && result.data.expiresAt > Date.now() ? result.data : null;
  } catch {
    return null;
  }
}

export default async function WhatsAppPage() {
  await requireAdmin();
  const pairing = await readStatus();
  const status = pairing?.status ?? "offline";
  const qr = status === "waiting" || status === "code_error" ? pairing?.image : undefined;
  const code = status === "code" ? pairing?.code : undefined;
  const [label, description] = details[status];

  return (
    <section className="max-w-xl">
      <h1 className="font-serif text-4xl text-silver">WhatsApp</h1>
      <div className="card mt-6 p-5 sm:p-7">
        <p className="font-medium text-lilac" role="status">{label}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
        {qr && (
          <Image src={qr} unoptimized width={320} height={320} alt="QR Code para conectar o WhatsApp" className="mt-5 h-auto w-full max-w-80 rounded-xl" />
        )}
        {code && (
          <p className="mt-5 select-all rounded-xl bg-surface-2 p-4 font-mono text-2xl tracking-widest text-silver" aria-label={`Código ${code.split("").join(" ")}`}>
            {code}
          </p>
        )}
      </div>
      {(status === "waiting" || status === "code_error") && (
        <div className="card mt-4 p-5 sm:p-7">
          <h2 className="mb-4 font-serif text-2xl text-silver">Conectar com número de telefone</h2>
          <AuthForm
            action={requestPhonePairing}
            fields={[{ name: "phone", label: "Número do WhatsApp com DDD", type: "tel", autoComplete: "tel" }]}
            submitLabel="Gerar código"
          />
        </div>
      )}
      <RefreshStatus />
    </section>
  );
}
