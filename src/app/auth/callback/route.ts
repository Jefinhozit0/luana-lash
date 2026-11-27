import { NextResponse, type NextRequest } from "next/server";
import { authClient } from "@/lib/supabase/server";

// Destino dos links de confirmação de e-mail e recuperação de senha.
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const nextParam = req.nextUrl.searchParams.get("next") ?? "/minha-conta";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/minha-conta";
  const recoveryFailed = () => NextResponse.redirect(new URL("/esqueci-senha?erro=link", req.url));
  if (code) {
    const supabase = await authClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error && next === "/nova-senha") return recoveryFailed();
  } else if (next === "/nova-senha") {
    return recoveryFailed();
  }
  return NextResponse.redirect(new URL(next, req.url));
}
