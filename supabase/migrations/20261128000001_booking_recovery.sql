alter table public.appointments
  add column if not exists deposit_reminder_sent_at timestamptz;

create table if not exists public.waitlist_entries (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  phone text not null check (phone ~ '^55[0-9]{10,11}$'),
  period text not null check (period in ('any', 'morning', 'afternoon', 'evening')),
  created_at timestamptz not null default now(),
  notified_at timestamptz,
  unique (service_id, phone, period)
);

alter table public.waitlist_entries enable row level security;
