-- Redeem codes can unlock any set of tools (Exam Rescue, Coursework Command, Student Balance).
alter table public.redeem_codes
  add column if not exists tools text[] not null default '{exam-rescue}';

create or replace function public.redeem_code(p_code text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_days integer;
  v_tools text[];
  v_tool text;
  v_until timestamptz;
  v_last timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Please sign in first.';
  end if;

  update redeem_codes
     set used_by = auth.uid(), used_at = now()
   where code = upper(trim(p_code)) and used_by is null
  returning days, tools into v_days, v_tools;

  if v_days is null then
    raise exception 'That code is not valid or has already been used.';
  end if;

  foreach v_tool in array v_tools loop
    if v_tool = 'exam-rescue' then
      update accounts
         set paid_until = greatest(coalesce(paid_until, now()), now()) + make_interval(days => v_days)
       where user_id = auth.uid()
      returning paid_until into v_until;
    elsif v_tool in ('coursework', 'balance') then
      insert into product_access (user_id, product, paid_until)
      values (auth.uid(), v_tool, now() + make_interval(days => v_days))
      on conflict (user_id, product) do update
        set paid_until = greatest(coalesce(product_access.paid_until, now()), now()) + make_interval(days => v_days)
      returning paid_until into v_until;
    end if;
    v_last := greatest(coalesce(v_last, v_until), v_until);
  end loop;

  return v_last;
end;
$$;

revoke all on function public.redeem_code(text) from public;
revoke execute on function public.redeem_code(text) from anon;
grant execute on function public.redeem_code(text) to authenticated;
