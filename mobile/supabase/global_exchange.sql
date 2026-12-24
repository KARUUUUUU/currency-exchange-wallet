-- Run after wallet_backend.sql. Safe to rerun. Demo balances only.
alter table public.wallet_accounts drop constraint if exists wallet_accounts_currency_check;
alter table public.wallet_accounts add constraint wallet_accounts_currency_check check (currency ~ '^[A-Z]{3}$');
alter table public.wallet_transactions drop constraint if exists wallet_transactions_currency_check;
alter table public.wallet_transactions add constraint wallet_transactions_currency_check check (currency ~ '^[A-Z]{3}$');
alter table public.wallet_accounts alter column balance type numeric(18,4);
alter table public.wallet_transactions alter column amount type numeric(18,4);
alter table public.wallet_transactions alter column source_amount type numeric(18,4);
alter table public.wallet_transactions alter column fee type numeric(18,4);

create or replace function public.exchange_money_global(
  p_user_id uuid, p_from text, p_to text, p_amount numeric, p_rate numeric, p_rate_updated_at timestamptz
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_received numeric(18,4); v_reference text; v_tx uuid;
begin
  if p_user_id is null or not exists (select 1 from auth.users where id = p_user_id) then raise exception 'Unknown account'; end if;
  if p_from !~ '^[A-Z]{3}$' or p_to !~ '^[A-Z]{3}$' or p_from = p_to then raise exception 'Choose two currencies'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 or p_amount <> round(p_amount, 4) then raise exception 'Enter a valid amount'; end if;
  if p_rate is null or p_rate <= 0 or p_rate > 10000000 then raise exception 'Invalid rate'; end if;
  if p_rate_updated_at is null or p_rate_updated_at > now() + interval '5 minutes' or p_rate_updated_at < now() - interval '48 hours' then raise exception 'Rate is too old'; end if;
  v_received := round(p_amount * p_rate, 4);
  if v_received <= 0 then raise exception 'Amount too small for this currency'; end if;
  insert into public.wallet_accounts (user_id, currency) values (p_user_id, p_to) on conflict (user_id, currency) do nothing;
  update public.wallet_accounts set balance = balance - p_amount where user_id = p_user_id and currency = p_from and balance >= p_amount;
  if not found then raise exception 'Insufficient balance'; end if;
  update public.wallet_accounts set balance = balance + v_received where user_id = p_user_id and currency = p_to;
  v_reference := 'EX-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.wallet_transactions (user_id, kind, title, detail, amount, currency, source_amount, fee, reference)
  values (p_user_id, 'exchange', p_from || ' → ' || p_to, 'Exchange from ' || p_from, v_received, p_to, p_amount, 0, v_reference)
  returning id into v_tx;
  insert into public.wallet_notifications (user_id, title, body, transaction_id) values (p_user_id, 'Exchange complete', 'Your ' || p_from || ' → ' || p_to || ' demo exchange is complete.', v_tx);
  return jsonb_build_object('reference', v_reference, 'received', v_received, 'from', p_from, 'to', p_to, 'rate', p_rate);
end; $$;
revoke all on function public.exchange_money_global(uuid,text,text,numeric,numeric,timestamptz) from public, anon, authenticated;
grant execute on function public.exchange_money_global(uuid,text,text,numeric,numeric,timestamptz) to service_role;
