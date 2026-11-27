import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import AuthShell from "@/components/AuthShell";
import { signIn } from "../auth-actions";

export const metadata = { title: "Entrar · Luana Ribeiro" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <AuthShell
      eyebrow="Bem-vinda de volta"
      title="Entrar"
      footer={
        <div className="flex justify-between">
          <Link href="/esqueci-senha" className="text-muted transition hover:text-lilac">Esqueci a senha</Link>
          <Link href="/cadastro" className="text-lilac transition hover:text-lilac-soft">Criar conta →</Link>
        </div>
      }
    >
      <AuthForm
        action={signIn}
        submitLabel="Entrar"
        hidden={next ? { next } : undefined}
        fields={[
          { name: "email", label: "E-mail", type: "email", autoComplete: "email" },
          { name: "password", label: "Senha", type: "password", autoComplete: "current-password" },
        ]}
      />
      <Link href="/reenviar-confirmacao" className="mt-4 block text-center text-sm text-lilac transition hover:text-lilac-soft">
        Reenviar link de confirmação
      </Link>
    </AuthShell>
  );
}
