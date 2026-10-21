// Brasil não tem horário de verão desde 2019: São Paulo é sempre UTC-3.
export const TZ = "America/Sao_Paulo";
const OFFSET = "-03:00";

/** "2026-10-21" + "14:30" (horário de Brasília) -> Date */
export function localToDate(date: string, time: string): Date {
  return new Date(`${date}T${time.slice(0, 5)}:00${OFFSET}`);
}

/** Date -> "2026-10-21" no fuso de Brasília */
export function dateKey(d: Date | string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(d));
}

/** Date -> "14:30" no fuso de Brasília */
export function timeKey(d: Date | string): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(d));
}

export function todayKey(): string {
  return dateKey(new Date());
}

/** Dia da semana (0=domingo) de uma data "YYYY-MM-DD" */
export function weekdayOf(date: string): number {
  return new Date(`${date}T12:00:00${OFFSET}`).getUTCDay();
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00${OFFSET}`);
  d.setUTCDate(d.getUTCDate() + days);
  return dateKey(d);
}

/** "10:30" -> 630 */
export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

export function fmtDateLong(d: Date | string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ, weekday: "long", day: "2-digit", month: "long",
  }).format(new Date(d));
}

export function fmtDateShort(d: Date | string): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(d));
}

export function fmtDateTime(d: Date | string): string {
  return `${fmtDateShort(d)} às ${timeKey(d)}`;
}

export function fmtMoney(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

export function fmtDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

/** Normaliza telefone brasileiro para só dígitos com DDI 55. */
export function normalizePhone(raw: string): string {
  let digits = raw.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length === 10 || digits.length === 11) digits = "55" + digits;
  return digits;
}

export function isValidPhone(raw: string): boolean {
  const p = normalizePhone(raw);
  return p.startsWith("55") && (p.length === 12 || p.length === 13);
}

export function fmtPhone(p: string): string {
  const d = p.replace(/^55/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return p;
}

export function waLink(phone: string, text: string): string {
  return `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(text)}`;
}

export function depositFor(priceCents: number, type: string, value: number): number {
  if (type === "percent") return Math.round((priceCents * value) / 100);
  if (type === "fixed") return Math.min(value, priceCents);
  return 0;
}

/** "150,00" ou "150" -> 15000 */
export function parseMoney(raw: string): number {
  const n = Number(raw.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}
