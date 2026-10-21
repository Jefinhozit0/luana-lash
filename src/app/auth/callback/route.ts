import { NextResponse, type NextRequest } from "next/server";
import { authClient } from "@/lib/supabase/server";

// Destino dos links de confirmação de e-mail e recuperação de senha.
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const nextParam = req.nextUrl.searchParams.get("next") ?? "/minha-conta";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/minha-conta";
  if (code) {
    const supabase = await authClient();
    await supabase.auth.exchangeCodeForSession(code);
  }
  return NextResponse.redirect(new URL(next, req.url));
}
