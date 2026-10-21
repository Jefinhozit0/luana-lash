import AuthForm from "@/components/AuthForm";
import AuthShell from "@/components/AuthShell";
import { requireUser } from "@/lib/auth";
import { updatePassword } from "../auth-actions";

export default async function NewPasswordPage() {
  await requireUser("/nova-senha");
  return (
    <AuthShell eyebrow="Acesso" title="Nova senha">
      <AuthForm
        action={updatePassword}
        submitLabel="Salvar senha"
        fields={[{ name: "password", label: "Nova senha", type: "password", autoComplete: "new-password" }]}
      />
    </AuthShell>
  );
}
