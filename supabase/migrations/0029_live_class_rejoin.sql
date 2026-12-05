-- 0029: rejoining a live class you already joined doesn't count again
-- against the Free plan's monthly live-class limit.
-- Only needed if 0028 was run before this fix was added to it (commit 9f23461).
-- Safe to run either way: it just replaces the trigger function.

create or replace function public.billing_check_live_class_limit()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_limit int;
begin
  if exists (select 1 from live_classes where id = new.class_id and host_id = new.user_id) then
    return new;
  end if;
  -- rejoining a class already counted (upsert on the same row)
  if exists (select 1 from class_attendance where class_id = new.class_id and user_id = new.user_id) then
    return new;
  end if;
  if public.has_feature(new.user_id, 'live_classes') then
    return new;
  end if;
  v_limit := public.billing_limit(new.user_id, 'live_classes_per_month');
  if v_limit is not null and (
    select count(*) from class_attendance
    where user_id = new.user_id and joined_at >= date_trunc('month', now())
  ) >= v_limit then
    raise exception 'Your plan includes % live class(es) a month. Add Live classes to join more.', v_limit
      using errcode = 'P0001', hint = 'upgrade:live_classes';
  end if;
  return new;
end;
$$;
