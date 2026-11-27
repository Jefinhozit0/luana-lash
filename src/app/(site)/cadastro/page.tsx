import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import AuthShell from "@/components/AuthShell";
import { signUp } from "../auth-actions";

export const metadata = { title: "Criar conta · Luana Ribeiro" };

export default function SignUpPage() {
  return (
    <AuthShell
      eyebrow="Área da cliente"
      title="Criar conta"
      subtitle="Acompanhe seus horários, remarque com facilidade e veja seu histórico. Use o mesmo e-mail dos seus agendamentos."
      footer={
        <p className="text-center text-muted">
          Já tem conta? <Link href="/entrar" className="text-lilac transition hover:text-lilac-soft">Entrar</Link>
        </p>
      }
    >
      <AuthForm
        action={signUp}
        submitLabel="Criar conta"
        fields={[
          { name: "name", label: "Nome completo", autoComplete: "name" },
          { name: "phone", label: "WhatsApp", type: "tel", autoComplete: "tel", placeholder: "(11) 99999-9999" },
          { name: "email", label: "E-mail", type: "email", autoComplete: "email" },
          { name: "password", label: "Senha (mín. 6 caracteres)", type: "password", autoComplete: "new-password" },
        ]}
      />
      <Link href="/reenviar-confirmacao" className="mt-4 block text-center text-sm text-lilac transition hover:text-lilac-soft">
        Reenviar link de confirmação
      </Link>
    </AuthShell>
  );
}
