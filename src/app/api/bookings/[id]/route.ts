import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/supabase/admin";
import { reconcilePix } from "@/lib/pix-reconciliation";

// Consultado pela página do Pix a cada poucos segundos.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = req.nextUrl.searchParams.get("t");
  const supabase = db();
  await supabase.rpc("expire_pending_payments");
  const { data } = await supabase
    .from("appointments")
    .select("status, payment_id, manage_token")
    .eq("id", id)
    .maybeSingle();
  if (!data || data.manage_token !== token) return NextResponse.json({ error: "Não encontrado" }, { status: 404 });

  // Plano B caso o webhook atrase: consulta o Mercado Pago diretamente
  if (data.status === "pending_payment" && data.payment_id) {
    try {
      const payment = await reconcilePix(id);
      if (payment === "paid" || payment === "expired") {
        const { data: updated } = await supabase.from("appointments").select("status").eq("id", id).maybeSingle();
        return NextResponse.json({ status: updated?.status ?? data.status });
      }
    } catch (e) {
      console.error(e);
    }
  }
  return NextResponse.json({ status: data.status });
}
