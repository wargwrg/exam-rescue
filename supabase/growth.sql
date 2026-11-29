-- Clutch Up! growth features: referrals, trial-ending emails, owner stats.
-- Safe to run more than once.

-- 1. New account fields. Students can read them but never write them (only the functions below can).
alter table public.accounts add column if not exists bonus_days int not null default 0;
alter table public.accounts add column if not exists referral_code text unique;
alter table public.accounts add column if not exists referred_by uuid references auth.users (id) on delete set null;
alter table public.accounts add column if not exists email_opt_out boolean not null default false;

-- 2. Referrals: one row per friend who joined with someone's link.
create table if not exists public.referrals (
  friend_id uuid primary key references auth.users (id) on delete cascade,
  referrer_id uuid not null references auth.users (id) on delete cascade,
  rewarded boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id);
alter table public.referrals enable row level security;
drop policy if exists "see own referrals" on public.referrals;
create policy "see own referrals" on public.referrals
  for select to authenticated using ((select auth.uid()) = referrer_id or (select auth.uid()) = friend_id);
revoke all on public.referrals from anon, authenticated;
grant select on public.referrals to authenticated;

-- How many days each side gets, and the most a referrer can earn.
create or replace function public.referral_days() returns int language sql immutable set search_path = public as $$ select 7 $$;
create or replace function public.referral_max() returns int language sql immutable set search_path = public as $$ select 5 $$;

-- Your share code (made the first time you ask) and how many friends have earned you days.
create or replace function public.my_referral()
returns table (code text, rewarded int, max_rewards int, days int)
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  i int := 0;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  select a.referral_code into v_code from accounts a where a.user_id = v_uid;
  if v_code is null then
    loop
      -- 6 characters, no look-alikes (0/O, 1/I/L)
      v_code := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
                 from generate_series(1, 6));
      begin
        update accounts set referral_code = v_code where user_id = v_uid and referral_code is null;
        exit;
      exception when unique_violation then
        i := i + 1;
        if i > 10 then raise; end if;
      end;
    end loop;
    select a.referral_code into v_code from accounts a where a.user_id = v_uid;
  end if;
  return query
    select v_code,
           (select count(*)::int from referrals r where r.referrer_id = v_uid and r.rewarded),
           referral_max(),
           referral_days();
end $$;
revoke all on function public.my_referral() from public, anon;
grant execute on function public.my_referral() to authenticated;

-- Adds days to every tool a student has: extends a paid pass if active, otherwise the free trial.
create or replace function public.grant_bonus_days(p_user uuid, p_days int)
returns void language plpgsql security definer set search_path = public as $$
begin
  -- Exam Rescue (and every trial that hasn't started yet) uses bonus_days on the account
  update accounts set bonus_days = bonus_days + p_days where user_id = p_user;
  update accounts set paid_until = paid_until + make_interval(days => p_days)
   where user_id = p_user and paid_until > now();
  update product_access set paid_until = paid_until + make_interval(days => p_days)
   where user_id = p_user and paid_until > now();
end $$;
revoke all on function public.grant_bonus_days(uuid, int) from public, anon, authenticated;

-- Called once by a new student who arrived through a friend's link.
-- Rules: account must be new (under 2 days old), can't use your own code, only one referral per student,
-- and a referrer earns days for at most referral_max() friends.
create or replace function public.claim_referral(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_ref uuid;
  v_started timestamptz;
  v_count int;
begin
  if v_uid is null then return 'not_signed_in'; end if;
  select a.user_id into v_ref from accounts a where a.referral_code = upper(trim(p_code));
  if v_ref is null then return 'unknown_code'; end if;
  if v_ref = v_uid then return 'own_code'; end if;
  select a.trial_started_at into v_started from accounts a where a.user_id = v_uid;
  if v_started is null or v_started < now() - interval '2 days' then return 'not_new'; end if;
  if exists (select 1 from referrals where friend_id = v_uid) then return 'already'; end if;

  select count(*) into v_count from referrals where referrer_id = v_ref and rewarded;
  insert into referrals (friend_id, referrer_id, rewarded) values (v_uid, v_ref, v_count < referral_max());
  update accounts set referred_by = v_ref where user_id = v_uid;
  perform grant_bonus_days(v_uid, referral_days());
  if v_count < referral_max() then perform grant_bonus_days(v_ref, referral_days()); end if;
  return 'ok';
end $$;
revoke all on function public.claim_referral(text) from public, anon;
grant execute on function public.claim_referral(text) to authenticated;

-- 3. Trial-ending emails: remembers what was sent so nobody gets the same email twice.
create table if not exists public.email_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,          -- 'trial_ending' | 'trial_ended'
  tool text not null,          -- 'exam-rescue' | 'coursework' | 'balance'
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, tool)
);
alter table public.email_log enable row level security;
revoke all on public.email_log from anon, authenticated; -- server only

-- 4. Owner-only numbers: sign-ups, trials and passes per tool.
create or replace function public.owner_stats()
returns json language plpgsql security definer set search_path = public as $$
declare v json;
begin
  if coalesce(auth.jwt() ->> 'email', '') <> 'julianjborg10@gmail.com' then raise exception 'not allowed'; end if;
  select json_build_object(
    'accounts', (select count(*) from accounts),
    'accounts_7d', (select count(*) from accounts where trial_started_at > now() - interval '7 days'),
    'accounts_30d', (select count(*) from accounts where trial_started_at > now() - interval '30 days'),
    'paid_exam_rescue', (select count(*) from accounts where paid_until > now()),
    'trials_coursework', (select count(*) from product_access where product = 'coursework' and trial_started_at is not null),
    'paid_coursework', (select count(*) from product_access where product = 'coursework' and paid_until > now()),
    'trials_balance', (select count(*) from product_access where product = 'balance' and trial_started_at is not null),
    'paid_balance', (select count(*) from product_access where product = 'balance' and paid_until > now()),
    'paying_students', (select count(distinct u) from (
        select user_id u from accounts where paid_until > now()
        union select user_id from product_access where paid_until > now()) s),
    'referrals', (select count(*) from referrals),
    'trial_emails_sent', (select count(*) from email_log),
    'opted_out', (select count(*) from accounts where email_opt_out),
    'daily_signups', (select coalesce(json_agg(json_build_object('day', d, 'n', n) order by d), '[]'::json) from (
        select date_trunc('day', trial_started_at)::date d, count(*) n from accounts
         where trial_started_at > now() - interval '30 days' group by 1) x)
  ) into v;
  return v;
end $$;
revoke all on function public.owner_stats() from public, anon;
grant execute on function public.owner_stats() to authenticated;
