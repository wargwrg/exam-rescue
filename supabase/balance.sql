-- Clutch Up! platform: Student Balance. Safe to run more than once.

-- One row per student: jobs, shifts, payments, expenses, budgets, savings, recurring costs and
-- settings as JSON (same pattern as Exam Rescue and Coursework Command). Manual tracking only:
-- no bank details are ever stored.
create table if not exists public.balance (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint balance_data_size check (octet_length(data::text) < 2000000),
  constraint balance_data_object check (jsonb_typeof(data) = 'object')
);
alter table public.balance enable row level security;

drop policy if exists "read own balance" on public.balance;
create policy "read own balance" on public.balance
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "create own balance" on public.balance;
create policy "create own balance" on public.balance
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "update own balance" on public.balance;
create policy "update own balance" on public.balance
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.balance from anon, authenticated;
grant select on public.balance to authenticated;
grant insert (user_id, data, updated_at) on public.balance to authenticated;
grant update (data, updated_at) on public.balance to authenticated;

-- Free trials can now start for Student Balance too.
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
  if p_product not in ('coursework', 'balance') then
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
