-- =====================================================================
-- Luana Ribeiro Lash Designer - schema do sistema de agendamento
-- Rode este arquivo inteiro no SQL Editor do Supabase (uma única vez).
-- =====================================================================

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
-- Perfis (usuárias que fazem login: clientes e admin)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  email text,
  role text not null default 'client' check (role in ('client', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    new.email
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Clientes (com ou sem login; identificadas pelo telefone)
-- ---------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,          -- só dígitos, com DDI: 5511999998888
  email text,
  user_id uuid references auth.users on delete set null,
  notes text,                           -- ficha: alergias, curvatura, espessura...
  created_at timestamptz not null default now()
);
create index if not exists customers_user_idx on public.customers (user_id);
create index if not exists customers_email_idx on public.customers (lower(email));

create table if not exists public.customer_lash_maps (
  customer_id uuid primary key references public.customers(id) on delete cascade,
  mapping jsonb not null
);

alter table public.customer_lash_maps enable row level security;
revoke all on public.customer_lash_maps from anon, authenticated;
grant select, insert, update on public.customer_lash_maps to service_role;

-- ---------------------------------------------------------------------
-- Serviços
-- ---------------------------------------------------------------------
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  category text not null default 'Extensão',
  duration_min int not null check (duration_min > 0),
  price_cents int not null check (price_cents >= 0),
  maintenance_days int,                 -- retorno sugerido (lembrete de manutenção)
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Horário de funcionamento (0 = domingo ... 6 = sábado)
-- ---------------------------------------------------------------------
create table if not exists public.business_hours (
  weekday smallint primary key check (weekday between 0 and 6),
  is_open boolean not null default false,
  open_time time,
  close_time time,
  break_start time,
  break_end time
);

-- ---------------------------------------------------------------------
-- Bloqueios de agenda (folgas, feriados, cursos...)
-- ---------------------------------------------------------------------
create table if not exists public.time_off (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  reason text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Configurações (linha única)
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  business_name text not null default 'Luana Ribeiro Lash Designer',
  whatsapp text not null default '',    -- WhatsApp da Luana (com DDI)
  address text not null default '',
  instagram text not null default '',
  pix_key text not null default '',     -- usado quando o Mercado Pago não está configurado
  slot_interval_min int not null default 30,
  buffer_min int not null default 15,   -- intervalo entre atendimentos
  min_advance_hours int not null default 3,
  max_advance_days int not null default 60,
  deposit_type text not null default 'percent' check (deposit_type in ('none', 'percent', 'fixed')),
  deposit_value int not null default 30, -- % ou centavos (se fixed)
  payment_timeout_min int not null default 30,
  cancel_min_hours int not null default 24,
  policies text not null default ''
);

-- ---------------------------------------------------------------------
-- Agendamentos
-- ---------------------------------------------------------------------
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers on delete restrict,
  service_id uuid references public.services on delete set null,
  service_name text not null,
  price_cents int not null,
  duration_min int not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'confirmed', 'completed', 'cancelled', 'no_show')),
  deposit_cents int not null default 0,
  deposit_paid boolean not null default false,
  payment_id text,
  pix_qr_code text,
  pix_qr_base64 text,
  payment_expires_at timestamptz,
  notes text,
  source text not null default 'online' check (source in ('online', 'admin')),
  manage_token uuid not null default gen_random_uuid(),
  reminder_sent_at timestamptz,
  deposit_expiry_followup_sent_at timestamptz,
  deposit_reminder_sent_at timestamptz,
  maintenance_reminder_sent_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now(),
  -- Garante no próprio banco que dois horários ativos nunca se sobrepõem
  constraint appointments_no_overlap exclude using gist (
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending_payment', 'confirmed'))
);
create index if not exists appointments_starts_idx on public.appointments (starts_at);
create index if not exists appointments_customer_idx on public.appointments (customer_id);
create index if not exists appointments_payment_idx on public.appointments (payment_id);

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

-- Libera horários cujo Pix não foi pago dentro do prazo
create or replace function public.expire_pending_payments()
returns void
language sql
as $$
  update public.appointments
     set status = 'cancelled',
         cancelled_at = now(),
         cancel_reason = 'Pagamento do sinal não realizado no prazo'
   where status = 'pending_payment'
     and payment_id is null
     and payment_expires_at is not null
     and payment_expires_at < now();
$$;

-- ---------------------------------------------------------------------
-- Segurança: todo acesso passa pelo servidor (service role).
-- RLS ligado e sem políticas = nada é acessível pela chave pública.
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.services enable row level security;
alter table public.business_hours enable row level security;
alter table public.time_off enable row level security;
alter table public.settings enable row level security;
alter table public.appointments enable row level security;

-- ---------------------------------------------------------------------
-- Dados iniciais (editáveis no painel)
-- ---------------------------------------------------------------------
insert into public.settings (id, policies) values (1,
'• O sinal garante o seu horário e é abatido do valor do procedimento.
• Cancelamentos ou remarcações com menos de 24h de antecedência não têm o sinal devolvido.
• Tolerância de 15 minutos de atraso; depois disso o atendimento pode ser reagendado.
• Venha sem maquiagem nos olhos e sem rímel.
• Manutenção recomendada a cada 15 a 21 dias.')
on conflict (id) do nothing;

insert into public.business_hours (weekday, is_open, open_time, close_time, break_start, break_end) values
  (0, false, null, null, null, null),
  (1, true, '09:00', '19:00', '12:00', '13:00'),
  (2, true, '09:00', '19:00', '12:00', '13:00'),
  (3, true, '09:00', '19:00', '12:00', '13:00'),
  (4, true, '09:00', '19:00', '12:00', '13:00'),
  (5, true, '09:00', '19:00', '12:00', '13:00'),
  (6, true, '09:00', '14:00', null, null)
on conflict (weekday) do nothing;

insert into public.services (name, description, category, duration_min, price_cents, maintenance_days, sort_order)
select * from (values
  ('Fio a Fio', 'Clássico e natural: um fio sintético aplicado em cada fio natural.', 'Extensão', 120, 15000, 21, 1),
  ('Volume Brasileiro', 'Fios em formato de Y para um olhar marcado e leve.', 'Extensão', 120, 17000, 21, 2),
  ('Volume Egípcio', 'Fios em W com efeito mais preenchido e definido.', 'Extensão', 130, 18000, 21, 3),
  ('Volume Russo', 'Fans artesanais para um olhar volumoso e sofisticado.', 'Extensão', 150, 20000, 21, 4),
  ('Mega Volume', 'Máximo volume e impacto, com fans ultrafinos.', 'Extensão', 180, 23000, 21, 5),
  ('Manutenção Fio a Fio', 'Reposição dos fios em até 21 dias.', 'Manutenção', 90, 10000, 21, 6),
  ('Manutenção Volume', 'Reposição dos fios de volume em até 21 dias.', 'Manutenção', 100, 12000, 21, 7),
  ('Lash Lifting', 'Curvatura e nutrição dos cílios naturais.', 'Cílios naturais', 60, 12000, 45, 8),
  ('Remoção', 'Remoção segura da extensão de cílios.', 'Outros', 30, 4000, null, 9)
) as v
where not exists (select 1 from public.services);

-- ---------------------------------------------------------------------
-- Depois de criar sua conta no site, torne-a administradora:
--   update public.profiles set role = 'admin' where email = 'email-da-luana@exemplo.com';
-- ---------------------------------------------------------------------
