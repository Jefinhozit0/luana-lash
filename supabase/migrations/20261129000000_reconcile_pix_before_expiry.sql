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
