-- Run in Supabase SQL Editor. Guided portfolio wallet: no real funds or bank rails.
create extension if not exists pgcrypto;

create table if not exists public.wallet_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  currency text not null check (currency in ('PHP', 'USD')),
  balance numeric(14,2) not null default 0 check (balance >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, currency)
);

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('exchange', 'money_in', 'money_out')),
  title text not null,
  detail text not null,
  amount numeric(14,2) not null check (amount <> 0),
  currency text not null check (currency in ('PHP', 'USD')),
  source_amount numeric(14,2),
  fee numeric(14,2),
  reference text not null,
  created_at timestamptz not null default now()
);

create index if not exists wallet_transactions_user_created_idx
  on public.wallet_transactions (user_id, created_at desc);

create table if not exists public.wallet_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null,
  is_read boolean not null default false,
  transaction_id uuid references public.wallet_transactions(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists wallet_notifications_user_created_idx
  on public.wallet_notifications (user_id, created_at desc);

create table if not exists public.wallet_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  app_lock boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.wallet_exchange_rates (
  id uuid primary key default gen_random_uuid(),
  from_currency text not null check (from_currency in ('PHP', 'USD')),
  to_currency text not null check (to_currency in ('PHP', 'USD')),
  rate numeric(14,6) not null check (rate > 0),
  fee numeric(14,2) not null default 0 check (fee >= 0),
  created_at timestamptz not null default now(),
  unique (from_currency, to_currency)
);

insert into public.wallet_exchange_rates (from_currency, to_currency, rate, fee)
values ('USD', 'PHP', 58.25, 0.50)
on conflict (from_currency, to_currency) do nothing;

alter table public.wallet_accounts enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.wallet_notifications enable row level security;
alter table public.wallet_settings enable row level security;
alter table public.wallet_exchange_rates enable row level security;

revoke all on public.wallet_accounts, public.wallet_transactions, public.wallet_notifications,
  public.wallet_settings, public.wallet_exchange_rates from anon, authenticated;
grant select on public.wallet_accounts, public.wallet_transactions, public.wallet_notifications,
  public.wallet_settings, public.wallet_exchange_rates to authenticated;
grant update (is_read) on public.wallet_notifications to authenticated;
grant update (app_lock) on public.wallet_settings to authenticated;

drop policy if exists "Read own accounts" on public.wallet_accounts;
drop policy if exists "Read own transactions" on public.wallet_transactions;
drop policy if exists "Read own notifications" on public.wallet_notifications;
drop policy if exists "Mark own notifications read" on public.wallet_notifications;
drop policy if exists "Read own settings" on public.wallet_settings;
drop policy if exists "Update own settings" on public.wallet_settings;
drop policy if exists "Read exchange rates" on public.wallet_exchange_rates;

create policy "Read own accounts" on public.wallet_accounts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read own transactions" on public.wallet_transactions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read own notifications" on public.wallet_notifications
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Mark own notifications read" on public.wallet_notifications
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Read own settings" on public.wallet_settings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Update own settings" on public.wallet_settings
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Read exchange rates" on public.wallet_exchange_rates
  for select to authenticated using (true);

create or replace function public.ensure_wallet()
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  insert into public.wallet_accounts (user_id, currency)
  values (v_user, 'PHP'), (v_user, 'USD')
  on conflict (user_id, currency) do nothing;
  insert into public.wallet_settings (user_id) values (v_user)
  on conflict (user_id) do nothing;
  if found then
    insert into public.wallet_notifications (user_id, title, body)
    values (v_user, 'Wallet ready', 'Your personal wallet is ready to use.');
  end if;
end;
$$;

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

revoke all on function public.ensure_wallet() from public, anon;
revoke all on function public.demo_top_up(numeric) from public, anon;
revoke all on function public.exchange_money(numeric, numeric, numeric) from public, anon;
revoke all on function public.send_money(text, numeric) from public, anon;
grant execute on function public.ensure_wallet() to authenticated;
grant execute on function public.demo_top_up(numeric) to authenticated;
grant execute on function public.exchange_money(numeric, numeric, numeric) to authenticated;
grant execute on function public.send_money(text, numeric) to authenticated;

create or replace function public.search_wallet_activity(p_query text)
returns setof public.wallet_transactions
language sql stable security invoker set search_path = ''
as $$
  select * from public.wallet_transactions
  where user_id = (select auth.uid())
    and length(btrim(p_query)) between 1 and 80
    and (title ilike '%' || btrim(p_query) || '%' or detail ilike '%' || btrim(p_query) || '%')
  order by created_at desc
  limit 50;
$$;
revoke all on function public.search_wallet_activity(text) from public, anon;
grant execute on function public.search_wallet_activity(text) to authenticated;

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
revoke all on function public.demo_top_up_currency(numeric, text) from public, anon;
grant execute on function public.demo_top_up_currency(numeric, text) to authenticated;
