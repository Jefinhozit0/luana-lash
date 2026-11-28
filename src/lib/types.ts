export type AppointmentStatus = "pending_payment" | "confirmed" | "completed" | "cancelled" | "no_show";

export type Service = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  duration_min: number;
  price_cents: number;
  maintenance_days: number | null;
  active: boolean;
  sort_order: number;
};

export type BusinessHours = {
  weekday: number;
  is_open: boolean;
  open_time: string | null;
  close_time: string | null;
  break_start: string | null;
  break_end: string | null;
};

export type TimeOff = { id: string; starts_at: string; ends_at: string; reason: string | null };

export type Settings = {
  business_name: string;
  whatsapp: string;
  address: string;
  instagram: string;
  pix_key: string;
  slot_interval_min: number;
  buffer_min: number;
  min_advance_hours: number;
  max_advance_days: number;
  deposit_type: "none" | "percent" | "fixed";
  deposit_value: number;
  payment_timeout_min: number;
  cancel_min_hours: number;
  policies: string;
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  user_id: string | null;
  notes: string | null;
  created_at: string;
};

export type Appointment = {
  id: string;
  customer_id: string;
  service_id: string | null;
  service_name: string;
  price_cents: number;
  duration_min: number;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  deposit_cents: number;
  deposit_paid: boolean;
  payment_id: string | null;
  pix_qr_code: string | null;
  pix_qr_base64: string | null;
  payment_expires_at: string | null;
  notes: string | null;
  source: "online" | "admin";
  manage_token: string;
  reminder_sent_at: string | null;
  deposit_reminder_sent_at?: string | null;
  deposit_expiry_followup_sent_at?: string | null;
  maintenance_reminder_sent_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  created_at: string;
};

export type AppointmentWithCustomer = Appointment & { customers: Customer };

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  pending_payment: "Aguardando sinal",
  confirmed: "Confirmado",
  completed: "Concluído",
  cancelled: "Cancelado",
  no_show: "Não compareceu",
};

export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
