import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl() || "http://localhost:3000"),
  title: "Luana Ribeiro · Lash Designer",
  description: "Extensão de cílios, volume russo, lash lifting e mais. Agende seu horário online.",
  icons: { icon: "/logo.jpg", apple: "/logo.jpg" },
  openGraph: { images: ["/logo.jpg"] },
};

export const viewport: Viewport = { themeColor: "#050407" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className={`${cormorant.variable} ${jost.variable} min-h-dvh`}>{children}</body>
    </html>
  );
}
