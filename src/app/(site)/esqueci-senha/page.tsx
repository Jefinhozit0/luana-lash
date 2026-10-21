import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import AuthShell from "@/components/AuthShell";
import { requestPasswordReset } from "../auth-actions";

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      eyebrow="Acesso"
      title="Recuperar senha"
      subtitle="Informe seu e-mail e enviaremos um link para criar uma nova senha."
      footer={<Link href="/entrar" className="text-muted transition hover:text-lilac">← Voltar para o login</Link>}
    >
      <AuthForm
        action={requestPasswordReset}
        submitLabel="Enviar link"
        fields={[{ name: "email", label: "E-mail", type: "email", autoComplete: "email" }]}
      />
    </AuthShell>
  );
}
