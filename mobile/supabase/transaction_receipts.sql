-- Link transaction notifications to their own receipt. Run after wallet_backend.sql and global_exchange.sql.
-- Historical transaction notifications have no reliable stored relationship; they remain unlinked.
alter table public.wallet_notifications add column if not exists transaction_id uuid references public.wallet_transactions(id) on delete set null;
create index if not exists wallet_notifications_transaction_idx on public.wallet_notifications (transaction_id);

create or replace function public.demo_top_up(p_amount numeric)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid(); v_tx uuid; v_reference text;
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 or p_amount <> round(p_amount, 2)
    then raise exception 'Enter a valid amount up to 100,000 PHP'; end if;
  perform public.ensure_wallet();
  update public.wallet_accounts set balance = balance + p_amount
  where user_id = v_user and currency = 'PHP';
  v_reference := 'TU-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.wallet_transactions (user_id, kind, title, detail, amount, currency, reference)
  values (v_user, 'money_in', 'Money added', 'Demo top up · Just now', p_amount, 'PHP', v_reference)
  returning id into v_tx;
  insert into public.wallet_notifications (user_id, title, body, transaction_id)
  values (v_user, 'Money added', 'A demo top up was added to your PHP wallet.', v_tx);
  return v_tx;
end;
$$;

create or replace function public.exchange_money(p_usd_amount numeric, p_expected_rate numeric, p_expected_fee numeric)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid(); v_rate numeric; v_fee numeric; v_received numeric; v_tx uuid; v_reference text;
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  if p_usd_amount is null or p_usd_amount <= 0 or p_usd_amount > 100000 or p_usd_amount <> round(p_usd_amount, 2)
    then raise exception 'Enter a valid USD amount'; end if;
  perform public.ensure_wallet();
  select rate, fee into v_rate, v_fee from public.wallet_exchange_rates
  where from_currency = 'USD' and to_currency = 'PHP';
  if v_rate is null then raise exception 'Exchange rate unavailable'; end if;
  if v_rate is distinct from p_expected_rate or v_fee is distinct from p_expected_fee
    then raise exception 'The exchange rate changed. Please review again.'; end if;
  update public.wallet_accounts set balance = balance - p_usd_amount - v_fee
  where user_id = v_user and currency = 'USD' and balance >= p_usd_amount + v_fee;
  if not found then raise exception 'Insufficient USD balance'; end if;
  v_received := round(p_usd_amount * v_rate, 2);
  update public.wallet_accounts set balance = balance + v_received
  where user_id = v_user and currency = 'PHP';
  v_reference := 'EX-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.wallet_transactions (user_id, kind, title, detail, amount, currency, source_amount, fee, reference)
  values (v_user, 'exchange', 'USD → PHP', 'Exchange · Just now', v_received, 'PHP', p_usd_amount, v_fee, v_reference)
  returning id into v_tx;
  insert into public.wallet_notifications (user_id, title, body, transaction_id)
  values (v_user, 'Exchange complete', 'Your USD → PHP exchange is complete.', v_tx);
  return v_tx;
end;
$$;

create or replace function public.send_money(p_recipient_email text, p_amount numeric)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_sender uuid := auth.uid(); v_recipient uuid; v_sender_email text; v_tx uuid; v_recipient_tx uuid; v_reference text;
begin
  if v_sender is null then raise exception 'Sign in required'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 or p_amount <> round(p_amount, 2)
    then raise exception 'Enter a valid amount up to 100,000 PHP'; end if;
  select id into v_recipient from auth.users
  where lower(email) = lower(btrim(p_recipient_email)) and email_confirmed_at is not null;
  if v_recipient is null then raise exception 'Recipient not found. Ask them to confirm their account first.'; end if;
  if v_recipient = v_sender then raise exception 'Choose another account'; end if;
  select email into v_sender_email from auth.users where id = v_sender;
  perform public.ensure_wallet();
  insert into public.wallet_accounts (user_id, currency) values (v_recipient, 'PHP'), (v_recipient, 'USD')
  on conflict (user_id, currency) do nothing;
  perform 1 from public.wallet_accounts
  where currency = 'PHP' and user_id in (v_sender, v_recipient)
  order by user_id for update;
  update public.wallet_accounts set balance = balance - p_amount
  where user_id = v_sender and currency = 'PHP' and balance >= p_amount;
  if not found then raise exception 'Insufficient PHP balance'; end if;
  update public.wallet_accounts set balance = balance + p_amount
  where user_id = v_recipient and currency = 'PHP';
  v_reference := 'TR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.wallet_transactions (user_id, kind, title, detail, amount, currency, reference)
  values (v_sender, 'money_out', 'Sent money', 'To ' || lower(btrim(p_recipient_email)), -p_amount, 'PHP', v_reference)
  returning id into v_tx;
  insert into public.wallet_transactions (user_id, kind, title, detail, amount, currency, reference)
  values (v_recipient, 'money_in', 'Money received', 'From ' || v_sender_email, p_amount, 'PHP', v_reference)
  returning id into v_recipient_tx;
  insert into public.wallet_notifications (user_id, title, body, transaction_id)
  values (v_sender, 'Money sent', 'Your demo transfer is complete.', v_tx),
         (v_recipient, 'Money received', 'A demo transfer was added to your PHP wallet.', v_recipient_tx);
  return v_tx;
end;
$$;

create or replace function public.demo_top_up_currency(p_amount numeric, p_currency text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid(); v_tx uuid; v_reference text;
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  if p_currency not in ('PHP', 'USD') or p_currency is null
    then raise exception 'Choose PHP or USD'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 or p_amount <> round(p_amount, 2)
    then raise exception 'Enter a valid amount up to 100,000'; end if;
  perform public.ensure_wallet();
  update public.wallet_accounts set balance = balance + p_amount
  where user_id = v_user and currency = p_currency;
  v_reference := 'TU-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.wallet_transactions (user_id, kind, title, detail, amount, currency, reference)
  values (v_user, 'money_in', 'Money added', 'Demo top up · Just now', p_amount, p_currency, v_reference)
  returning id into v_tx;
  insert into public.wallet_notifications (user_id, title, body, transaction_id)
  values (v_user, 'Money added', 'A demo top up was added to your ' || p_currency || ' wallet.', v_tx);
  return v_tx;
end;
$$;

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
