-- =====================================================================
-- 0031: Email templates editable in Admin → Emails (super admins)
--
-- The default text of every email lives in code
-- (supabase/functions/_shared/emailTemplates.js). A row here replaces it:
--   * a built-in email (welcome, payment_approved, ...): subject/body/footer
--     replace the default; null keeps the default. enabled = false stops
--     that email (the outbox row is marked 'skipped').
--   * a custom email (is_custom = true, key starts with custom_): an email
--     the super admin writes and sends by hand to one person or a group.
--
-- The send-emails function reads this table with the service role.
-- Safe to run more than once.
-- =====================================================================

create table if not exists email_templates (
  key         text primary key check (key ~ '^[a-z0-9_]{2,60}$'),
  name        text,
  description text,
  subject     text check (subject is null or length(subject) <= 300),
  body        text check (body is null or length(body) <= 100000),
  footer      text check (footer is null or length(footer) <= 300),
  is_custom   boolean not null default false,
  enabled     boolean not null default true,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references profiles(id) on delete set null,
  constraint email_templates_custom_key check (not is_custom or key like 'custom\_%'),
  constraint email_templates_custom_text check (not is_custom or (subject is not null and body is not null))
);

alter table email_templates enable row level security;

drop policy if exists "Super admins manage email templates" on email_templates;
create policy "Super admins manage email templates"
  on email_templates for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

grant select, insert, update, delete on email_templates to authenticated;

-- Who changed it and when, plus a line in the audit log.
create or replace function public.email_templates_touch()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    new.updated_at := now();
    new.updated_by := coalesce(auth.uid(), new.updated_by);
  end if;
  if auth.uid() is not null then
    insert into audit_log (actor_id, action, details)
    values (
      auth.uid(),
      case tg_op when 'DELETE' then 'email_template_deleted' else 'email_template_saved' end,
      jsonb_build_object(
        'key', coalesce(new.key, old.key),
        'name', coalesce(new.name, old.name),
        'enabled', case when tg_op = 'DELETE' then null else new.enabled end
      )
    );
  end if;
  return case tg_op when 'DELETE' then old else new end;
end;
$$;

drop trigger if exists email_templates_touch on email_templates;
create trigger email_templates_touch
  before insert or update or delete on email_templates
  for each row execute function public.email_templates_touch();

-- An email type switched off is marked 'skipped' instead of sent.
do $$
declare c text;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.email_outbox'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table email_outbox drop constraint %I', c);
  end loop;
  alter table email_outbox add constraint email_outbox_status_check
    check (status in ('queued', 'sending', 'sent', 'failed', 'skipped'));
end;
$$;

-- ---------------------------------------------------------------------
-- Send a test of any email to yourself (or another address), filled with
-- the sample data the editor shows. Sent even if the email type is off.
-- ---------------------------------------------------------------------
create or replace function public.send_test_email(p_key text, p_data jsonb default '{}'::jsonb, p_to text default null)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  v_to text;
begin
  if not public.is_super_admin() then
    raise exception 'Only a super admin can send test emails';
  end if;
  if p_key is null or p_key !~ '^[a-z0-9_]{2,60}$' then
    raise exception 'Unknown email type';
  end if;
  v_to := lower(btrim(coalesce(nullif(btrim(p_to), ''), (select email from profiles where id = auth.uid()))));
  if v_to is null or v_to !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address';
  end if;
  -- Ten tests a minute is plenty and keeps a stuck button from flooding.
  if (select count(*) from email_outbox where created_at > now() - interval '1 minute' and data ? '_test') >= 10 then
    raise exception 'Too many test emails. Wait a minute and try again.';
  end if;
  insert into email_outbox (to_email, template, data)
  values (v_to, p_key, coalesce(p_data, '{}'::jsonb) || jsonb_build_object('_test', true));
  return v_to;
end;
$$;
revoke all on function public.send_test_email(text, jsonb, text) from public, anon;
grant execute on function public.send_test_email(text, jsonb, text) to authenticated;

-- ---------------------------------------------------------------------
-- Custom emails: who would get one, and sending it.
-- Audiences: one (p_to), students, parents, teachers, schools, everyone.
-- Only approved accounts; at most 300 at a time (the free Brevo plan
-- sends 300 a day).
-- ---------------------------------------------------------------------
create or replace function public.custom_email_recipients(p_audience text)
returns table (email text, name text)
language sql stable security definer
set search_path = public
as $$
  select p.email, coalesce(nullif(btrim(p.full_name), ''), split_part(p.email, '@', 1))
  from profiles p
  where p.status = 'approved'
    and p.email is not null and position('@' in p.email) > 0
    and case p_audience
          when 'everyone' then true
          when 'students' then coalesce(p.account_type, 'student') = 'student' and p.role = 'student'
          when 'parents'  then p.account_type = 'parent'
          when 'teachers' then p.account_type = 'teacher' or p.role = 'teacher'
          when 'schools'  then p.account_type = 'school'
          else false
        end
$$;
revoke all on function public.custom_email_recipients(text) from public, anon, authenticated;

create or replace function public.custom_email_audience_count(p_audience text)
returns int
language plpgsql stable security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only a super admin can do this';
  end if;
  return (select count(*) from public.custom_email_recipients(p_audience));
end;
$$;
revoke all on function public.custom_email_audience_count(text) from public, anon;
grant execute on function public.custom_email_audience_count(text) to authenticated;

create or replace function public.send_custom_email(p_key text, p_audience text, p_to text default null)
returns int
language plpgsql security definer
set search_path = public
as $$
declare
  v_tpl  email_templates%rowtype;
  v_to   text;
  v_name text;
  n      int := 0;
begin
  if not public.is_super_admin() then
    raise exception 'Only a super admin can send emails';
  end if;
  select * into v_tpl from email_templates where key = p_key and is_custom;
  if not found then
    raise exception 'Save the email first';
  end if;
  if not v_tpl.enabled then
    raise exception 'This email is switched off. Switch it on to send it.';
  end if;

  if p_audience = 'one' then
    v_to := lower(btrim(coalesce(p_to, '')));
    if v_to !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      raise exception 'Enter a valid email address';
    end if;
    select coalesce(nullif(btrim(full_name), ''), split_part(email, '@', 1)) into v_name
    from profiles where lower(email) = v_to limit 1;
    insert into email_outbox (to_email, template, data)
    values (v_to, p_key, jsonb_build_object('name', coalesce(v_name, ''), 'email', v_to));
    n := 1;
  else
    if p_audience not in ('students', 'parents', 'teachers', 'schools', 'everyone') then
      raise exception 'Unknown group';
    end if;
    select count(*) into n from public.custom_email_recipients(p_audience);
    if n = 0 then
      raise exception 'Nobody is in that group yet';
    end if;
    if n > 300 then
      raise exception 'That group has % people. The email service sends at most 300 a day, so send to a smaller group.', n;
    end if;
    insert into email_outbox (to_email, template, data)
    select r.email, p_key, jsonb_build_object('name', r.name, 'email', r.email)
    from public.custom_email_recipients(p_audience) r;
  end if;

  insert into audit_log (actor_id, action, details)
  values (auth.uid(), 'email_sent', jsonb_build_object('key', p_key, 'name', v_tpl.name, 'audience', p_audience, 'count', n));
  return n;
end;
$$;
revoke all on function public.send_custom_email(text, text, text) from public, anon;
grant execute on function public.send_custom_email(text, text, text) to authenticated;
