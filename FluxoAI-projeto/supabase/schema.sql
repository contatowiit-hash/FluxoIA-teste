create extension if not exists pgcrypto;

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  amount numeric(12, 2) not null check (amount >= 0),
  category text not null,
  type text not null check (type in ('income', 'expense')),
  date date not null,
  notes text,
  created_at timestamptz not null default now()
);

alter table public.transactions enable row level security;

grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.transactions to authenticated, service_role;

drop policy if exists "Users can read their own transactions" on public.transactions;
drop policy if exists "Users can create their own transactions" on public.transactions;
drop policy if exists "Users can update their own transactions" on public.transactions;
drop policy if exists "Users can delete their own transactions" on public.transactions;

create policy "Users can read their own transactions"
  on public.transactions for select
  using (auth.uid() = user_id);

create policy "Users can create their own transactions"
  on public.transactions for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own transactions"
  on public.transactions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own transactions"
  on public.transactions for delete
  using (auth.uid() = user_id);

create index if not exists transactions_user_date_idx
  on public.transactions (user_id, date desc);
