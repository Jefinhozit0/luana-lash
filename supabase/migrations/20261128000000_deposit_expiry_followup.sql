alter table public.appointments
  add column if not exists deposit_expiry_followup_sent_at timestamptz;
