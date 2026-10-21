import PointerGlow from "@/components/PointerGlow";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export const dynamic = "force-dynamic";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PointerGlow />
      <SiteHeader />
      <main className="fade-in">{children}</main>
      <SiteFooter />
    </>
  );
}
