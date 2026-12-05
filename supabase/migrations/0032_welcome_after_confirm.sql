-- =====================================================================
-- 0032: Welcome email after the email is confirmed, not at sign-up.
--
-- Before: "Welcome, your account is ready" went out with "Confirm your
-- email", and also to people who never confirmed. Now:
--   * sign-up: only the admin alert (and the confirm email from Auth);
--   * email confirmed (auth.users.email_confirmed_at first set): the
--     welcome email, plus an 'email_confirmed' funnel event;
--   * an account that is confirmed at once (Google sign-in, or confirm
--     email switched off) gets the welcome right away, as before.
-- Safe to run more than once.
-- =====================================================================

create or replace function public.email_on_profile_change()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_data jsonb := jsonb_build_object(
    'name', coalesce(nullif(btrim(new.full_name), ''), split_part(new.email, '@', 1)),
    'email', new.email,
    'account_type', new.account_type,
    'phone', coalesce(new.phone, ''),
    'school', coalesce(new.school_name, '')
  );
  v_confirmed boolean;
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      perform public.queue_email(new.email, 'signup_received', v_data);
    else
      select u.email_confirmed_at is not null into v_confirmed from auth.users u where u.id = new.id;
      -- Not confirmed yet: the welcome waits for public.on_email_confirmed().
      if coalesce(v_confirmed, false) then
        perform public.queue_email(new.email, 'welcome', v_data);
      end if;
    end if;
    perform public.queue_admin_email('admin_new_signup', v_data);
  elsif new.status is distinct from old.status then
    if new.status = 'approved' and old.status = 'pending' then
      perform public.queue_email(new.email, 'signup_approved', v_data);
    elsif new.status = 'rejected' then
      perform public.queue_email(new.email, 'signup_rejected', v_data);
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.on_email_confirmed()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  p profiles%rowtype;
begin
  select * into p from profiles where id = new.id;
  if not found then
    return new;  -- the profile trigger runs on insert; nothing to do here
  end if;
  if p.status = 'approved' then
    perform public.queue_email(p.email, 'welcome', jsonb_build_object(
      'name', coalesce(nullif(btrim(p.full_name), ''), split_part(p.email, '@', 1)),
      'email', p.email
    ));
  end if;
  insert into analytics_events (name, user_id, props)
  values ('email_confirmed', new.id, jsonb_build_object('account_type', p.account_type));
  return new;
exception when others then
  -- Never block a sign-in because an email or event couldn't be queued.
  return new;
end;
$$;

drop trigger if exists on_email_confirmed on auth.users;
create trigger on_email_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.on_email_confirmed();
