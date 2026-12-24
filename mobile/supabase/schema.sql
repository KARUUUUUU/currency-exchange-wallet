-- Legacy records scaffold. The Figma wallet uses wallet_backend.sql instead.
-- This file is retained only for any records already created during initial setup.
create extension if not exists pgcrypto;

create table if not exists public.wallet_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  amount numeric(14, 2) not null check (amount > 0),
  currency text not null check (currency in ('PHP', 'USD')),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists wallet_records_user_created_idx
  on public.wallet_records (user_id, created_at desc);

alter table public.wallet_records enable row level security;

grant select, insert, update, delete on public.wallet_records to authenticated;

create policy "Users can select own wallet records"
  on public.wallet_records for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own wallet records"
  on public.wallet_records for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own wallet records"
  on public.wallet_records for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own wallet records"
  on public.wallet_records for delete to authenticated
  using ((select auth.uid()) = user_id);
