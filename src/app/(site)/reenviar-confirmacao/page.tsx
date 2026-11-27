import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import AuthShell from "@/components/AuthShell";
import { resendConfirmation } from "../auth-actions";

export const metadata = { title: "Reenviar confirmação · Luana Ribeiro" };

export default function ResendConfirmationPage() {
  return (
    <AuthShell
      eyebrow="Acesso"
      title="Reenviar confirmação"
      subtitle="Informe o e-mail que você usou no cadastro."
      footer={<Link href="/entrar" className="text-muted transition hover:text-lilac">← Voltar para o login</Link>}
    >
      <AuthForm
        action={resendConfirmation}
        submitLabel="Solicitar novo link"
        fields={[{ name: "email", label: "E-mail", type: "email", autoComplete: "email" }]}
      />
    </AuthShell>
  );
}
