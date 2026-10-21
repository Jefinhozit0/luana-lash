/**
 * URL pública do site, sempre com protocolo e sem barra final.
 * Aceita NEXT_PUBLIC_SITE_URL com ou sem "https://"; na Vercel, usa o domínio de produção como reserva.
 */
export function siteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    "";
  if (!raw) return "";
  const withProtocol = /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
  return withProtocol.replace(/\/+$/, "");
}
