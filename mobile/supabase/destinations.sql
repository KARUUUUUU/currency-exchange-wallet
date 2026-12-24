-- Saved payment destinations are references only. No bank credentials or payment rails are stored.
create table if not exists public.wallet_destinations (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 flow text not null default 'cash' check (flow in ('cash','transfer')),
 kind text not null check (kind in ('bank','ewallet','counter','biller','mobile_load','wallet_user')),
 provider text not null check (length(provider) between 2 and 80),
 label text not null check (length(label) between 2 and 80),
 account_hint text check (account_hint is null or account_hint ~ '^[0-9]{4}$'),
 recipient_email text,
 favorite boolean not null default false,
 last_used_at timestamptz,
 created_at timestamptz not null default now()
);
alter table public.wallet_destinations add column if not exists flow text not null default 'cash' check (flow in ('cash','transfer'));
create index if not exists wallet_destinations_user_idx on public.wallet_destinations(user_id,created_at desc);
alter table public.wallet_destinations enable row level security;
grant select,insert,update,delete on public.wallet_destinations to authenticated;
drop policy if exists "Read own destinations" on public.wallet_destinations;
drop policy if exists "Insert own destinations" on public.wallet_destinations;
drop policy if exists "Update own destinations" on public.wallet_destinations;
drop policy if exists "Delete own destinations" on public.wallet_destinations;
create policy "Read own destinations" on public.wallet_destinations for select to authenticated using (auth.uid()=user_id);
create policy "Insert own destinations" on public.wallet_destinations for insert to authenticated with check (auth.uid()=user_id);
create policy "Update own destinations" on public.wallet_destinations for update to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "Delete own destinations" on public.wallet_destinations for delete to authenticated using (auth.uid()=user_id);
