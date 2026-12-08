create table if not exists public.customer_lash_maps (
  customer_id uuid primary key references public.customers(id) on delete cascade,
  mapping jsonb not null
);

alter table public.customer_lash_maps enable row level security;
revoke all on public.customer_lash_maps from anon, authenticated;
grant select, insert, update on public.customer_lash_maps to service_role;
