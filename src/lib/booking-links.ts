export function bookingPath(serviceId?: string | null, date?: string) {
  const params = new URLSearchParams();
  if (serviceId) params.set("servico", serviceId);
  if (date) params.set("dia", date);
  return params.size ? `/agendar?${params}` : "/agendar";
}

export function matchesWaitlistPeriod(time: string, period: string) {
  if (period === "morning") return time < "12:00";
  if (period === "afternoon") return time >= "12:00" && time < "18:00";
  if (period === "evening") return time >= "18:00";
  return period === "any";
}
