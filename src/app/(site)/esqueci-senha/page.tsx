import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import AuthShell from "@/components/AuthShell";
import { requestPasswordReset } from "../auth-actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const { erro } = await searchParams;
  return (
    <AuthShell
      eyebrow="Acesso"
      title="Recuperar senha"
      subtitle="Informe seu e-mail e enviaremos um link para criar uma nova senha."
      footer={<Link href="/entrar" className="text-muted transition hover:text-lilac">← Voltar para o login</Link>}
    >
      {erro === "link" && (
        <p role="alert" className="mb-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          Não foi possível usar esse link. Peça um novo e abra-o no mesmo navegador usado para solicitar a recuperação.
        </p>
      )}
      <AuthForm
        action={requestPasswordReset}
        submitLabel="Enviar link"
        fields={[{ name: "email", label: "E-mail", type: "email", autoComplete: "email" }]}
      />
    </AuthShell>
  );
}
