-- Clutch Up! platform: Coursework Command + per-product access.
-- Safe to run more than once. Exam Rescue's tables are not changed.

-- 1. Coursework Command data: one row per student (assignments, tasks, logs, settings as JSON),
--    the same pattern Exam Rescue uses for its plan.
create table if not exists public.coursework (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint coursework_data_size check (octet_length(data::text) < 2000000),
  constraint coursework_data_object check (jsonb_typeof(data) = 'object')
);
alter table public.coursework enable row level security;

drop policy if exists "read own coursework" on public.coursework;
create policy "read own coursework" on public.coursework
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "create own coursework" on public.coursework;
create policy "create own coursework" on public.coursework
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "update own coursework" on public.coursework;
create policy "update own coursework" on public.coursework
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.coursework from anon, authenticated;
grant select on public.coursework to authenticated;
grant insert (user_id, data, updated_at) on public.coursework to authenticated;
grant update (data, updated_at) on public.coursework to authenticated;

-- 2. Access per product (trial + paid period). Exam Rescue keeps using accounts.trial_started_at /
--    accounts.paid_until; every newer product lives here so each can be sold separately or in bundles.
create table if not exists public.product_access (
  user_id uuid not null references auth.users (id) on delete cascade,
  product text not null check (product in ('coursework', 'balance')),
  trial_started_at timestamptz,
  paid_until timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, product)
);
alter table public.product_access enable row level security;

drop policy if exists "read own access" on public.product_access;
create policy "read own access" on public.product_access
  for select to authenticated using ((select auth.uid()) = user_id);
-- No insert/update policies: students can't grant themselves access.
revoke all on public.product_access from anon, authenticated;
grant select on public.product_access to authenticated;

-- Starts the free trial for a product the first time a student opens it. Never resets an existing trial.
create or replace function public.start_product_trial(p_product text)
returns public.product_access
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.product_access;
begin
  if auth.uid() is null then
    raise exception 'Please sign in first.';
  end if;
  if p_product not in ('coursework') then
    raise exception 'Unknown product.';
  end if;
  insert into product_access (user_id, product, trial_started_at)
  values (auth.uid(), p_product, now())
  on conflict (user_id, product) do update
    set trial_started_at = coalesce(product_access.trial_started_at, now())
  returning * into r;
  return r;
end;
$$;

revoke all on function public.start_product_trial(text) from public;
revoke execute on function public.start_product_trial(text) from anon;
grant execute on function public.start_product_trial(text) to authenticated;
