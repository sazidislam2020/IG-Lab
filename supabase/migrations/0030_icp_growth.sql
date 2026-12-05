-- =====================================================================
-- 0030: growth features from the ICP audit (docs/ICP_AUDIT.md)
--
--   1. No manual approval: new accounts start approved (email
--      verification is the only check). Waiting accounts are approved.
--   2. Sign-up details on profiles: who you are (student / parent /
--      teacher / school), class, phone, school, referral code, language,
--      parent email for weekly reports. update_my_details() edits them.
--   3. Parents: parent_links + link_child(), my_children_progress(),
--      and weekly progress emails (queue_parent_reports()).
--   4. Schools: school_requests (demo / pilot / quote form, open to
--      visitors), start_school_pilot() for admins, and admins (not only
--      the super admin) can manage school licences.
--   5. Referral partners: partners, partner_stats(), my_referral_stats().
--   6. Analytics: analytics_events + track_event() (visitors too) and
--      analytics_funnel() for the admin panel.
--   7. Site settings: contact WhatsApp, Meta Pixel id, GA4 id.
--   8. Progress for teachers' exports: licence_progress().
--
-- Safe to run more than once.
-- Afterwards (owner): in Supabase, Authentication -> Sign In / Providers ->
-- Email, keep "Confirm email" ON (that's now the only check). Optional
-- weekly parent emails:
--   select cron.schedule('parent-reports', '0 4 * * 5', 'select public.queue_parent_reports()');
-- =====================================================================


-- ---------------------------------------------------------------------
-- 2. PROFILE DETAILS (first, the sign-up trigger below uses them)
-- ---------------------------------------------------------------------
alter table profiles add column if not exists account_type text not null default 'student';
alter table profiles add column if not exists grade text;            -- 'class_1'..'class_12', 'university', 'job_seeker', 'other'
alter table profiles add column if not exists phone text;
alter table profiles add column if not exists school_name text;
alter table profiles add column if not exists referred_by text;      -- partner code, upper case
alter table profiles add column if not exists preferred_lang text not null default 'en';
alter table profiles add column if not exists parent_email text;
alter table profiles add column if not exists parent_reports boolean not null default true;
alter table profiles add column if not exists parent_code text;
alter table profiles add column if not exists parent_reported_at timestamptz;

update profiles set parent_code = upper(substr(md5(random()::text || id::text), 1, 8)) where parent_code is null;
alter table profiles alter column parent_code set default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
create unique index if not exists profiles_parent_code_idx on profiles(parent_code);

do $$ begin
  alter table profiles add constraint profiles_account_type_chk
    check (account_type in ('student', 'parent', 'teacher', 'school'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table profiles add constraint profiles_lang_chk check (preferred_lang in ('en', 'bn'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table profiles add constraint profiles_phone_chk check (phone is null or phone ~ '^\+?[0-9 ()-]{6,20}$');
exception when duplicate_object then null; end $$;

create index if not exists profiles_referred_by_idx on profiles(referred_by);
create index if not exists profiles_account_type_idx on profiles(account_type, created_at);

-- People edit their own details through this (the profiles table itself
-- is super-admin only for writes).
create or replace function public.update_my_details(p jsonb)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Sign in first'; end if;
  update profiles set
    full_name      = case when p ? 'full_name' then nullif(btrim(p->>'full_name'), '') else full_name end,
    account_type   = case when p ? 'account_type' and p->>'account_type' in ('student','parent','teacher','school') then p->>'account_type' else account_type end,
    grade          = case when p ? 'grade' then nullif(btrim(p->>'grade'), '') else grade end,
    phone          = case when p ? 'phone' then nullif(btrim(p->>'phone'), '') else phone end,
    school_name    = case when p ? 'school_name' then nullif(btrim(p->>'school_name'), '') else school_name end,
    preferred_lang = case when p->>'preferred_lang' in ('en','bn') then p->>'preferred_lang' else preferred_lang end,
    parent_email   = case when p ? 'parent_email' then nullif(lower(btrim(p->>'parent_email')), '') else parent_email end,
    parent_reports = case when p ? 'parent_reports' then coalesce((p->>'parent_reports')::boolean, parent_reports) else parent_reports end
  where id = v_uid;
end;
$$;
revoke all on function public.update_my_details(jsonb) from public, anon;
grant execute on function public.update_my_details(jsonb) to authenticated;

create or replace function public.new_parent_code()
returns text
language plpgsql security definer
set search_path = public
as $$
declare v text;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  v := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
  update profiles set parent_code = v where id = auth.uid();
  delete from parent_links where student_id = auth.uid();   -- a new code removes old parent links
  return v;
end;
$$;


-- ---------------------------------------------------------------------
-- 1. NO MANUAL APPROVAL
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_type text := coalesce(m->>'account_type', 'student');
  v_phone text := nullif(btrim(coalesce(m->>'phone', '')), '');
begin
  if v_type not in ('student', 'parent', 'teacher', 'school') then v_type := 'student'; end if;
  if v_phone is not null and v_phone !~ '^\+?[0-9 ()-]{6,20}$' then v_phone := null; end if;
  insert into public.profiles (id, email, full_name, status, account_type, grade, phone, school_name, referred_by, preferred_lang)
  values (
    new.id,
    new.email,
    nullif(btrim(coalesce(m->>'full_name', '')), ''),
    'approved',
    v_type,
    nullif(btrim(coalesce(m->>'grade', '')), ''),
    v_phone,
    nullif(btrim(coalesce(m->>'school_name', '')), ''),
    nullif(upper(btrim(coalesce(m->>'referred_by', ''))), ''),
    case when m->>'preferred_lang' = 'bn' then 'bn' else 'en' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Welcome email on sign-up (accounts no longer wait), and the admin hears
-- about every new account, with who they are.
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
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      perform public.queue_email(new.email, 'signup_received', v_data);
    else
      perform public.queue_email(new.email, 'welcome', v_data);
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

-- The app's fallback (when the sign-up trigger is slow) inserts a profile
-- as 'pending'; a student profile starts approved anyway.
create or replace function public.profile_insert_approved()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.role = 'student' and new.status = 'pending' then new.status := 'approved'; end if;
  return new;
end;
$$;
drop trigger if exists profile_insert_approved on profiles;
create trigger profile_insert_approved
  before insert on profiles
  for each row execute function public.profile_insert_approved();

-- Approve everyone still waiting (the guard trigger allows only a super
-- admin to change status, so it is paused for this one update).
alter table profiles disable trigger protect_profile_privileges;
update profiles set status = 'approved' where status = 'pending';
alter table profiles enable trigger protect_profile_privileges;


-- ---------------------------------------------------------------------
-- 3. PARENTS
-- ---------------------------------------------------------------------
create table if not exists parent_links (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid not null references profiles(id) on delete cascade,
  student_id  uuid not null references profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (parent_id, student_id),
  check (parent_id <> student_id)
);
create index if not exists parent_links_student_idx on parent_links(student_id);
alter table parent_links enable row level security;
drop policy if exists "Read own parent links" on parent_links;
create policy "Read own parent links" on parent_links for select
  using (parent_id = auth.uid() or student_id = auth.uid() or public.is_admin());
drop policy if exists "Remove own parent links" on parent_links;
create policy "Remove own parent links" on parent_links for delete
  using (parent_id = auth.uid() or student_id = auth.uid());

-- A parent types the code their child sees on their Profile page.
create or replace function public.link_child(p_code text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_child profiles%rowtype;
begin
  if v_uid is null then raise exception 'Sign in first'; end if;
  if (select count(*) from parent_links where parent_id = v_uid) >= 10 then
    raise exception 'You can follow up to 10 children';
  end if;
  select * into v_child from profiles where parent_code = upper(btrim(coalesce(p_code, '')));
  if not found then raise exception 'That code is not right. Ask your child for the code on their Profile page.'; end if;
  if v_child.id = v_uid then raise exception 'That is your own code'; end if;
  insert into parent_links (parent_id, student_id) values (v_uid, v_child.id) on conflict do nothing;
  update profiles set account_type = 'parent' where id = v_uid and account_type = 'student'
    and not exists (select 1 from submissions s where s.user_id = v_uid);
  return jsonb_build_object('ok', true, 'name', coalesce(v_child.full_name, split_part(v_child.email, '@', 1)));
end;
$$;

-- One student's progress summary (used by parents, reports and exports).
create or replace function public.student_progress(p_student uuid)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', p.id,
    'name', coalesce(nullif(btrim(p.full_name), ''), split_part(p.email, '@', 1)),
    'grade', p.grade,
    'points', coalesce((select sum(points) from points_ledger where user_id = p.id), 0),
    'tasks_passed', (select count(distinct task_id) from submissions where user_id = p.id and passed),
    'passed_7d', (select count(distinct task_id) from submissions where user_id = p.id and passed and created_at > now() - interval '7 days'),
    'tries_7d', (select count(*) from submissions where user_id = p.id and created_at > now() - interval '7 days'),
    'code_runs_7d', (select count(*) from sandbox_runs where user_id = p.id and created_at > now() - interval '7 days'),
    'classes_30d', (select count(*) from class_attendance where user_id = p.id and joined_at > now() - interval '30 days'),
    'last_active', greatest(
       (select max(created_at) from submissions where user_id = p.id),
       (select max(created_at) from sandbox_runs where user_id = p.id)),
    'plan', (select name from memberships where user_id = p.id and status = 'active'
               and (ends_at is null or ends_at > now()) order by created_at desc limit 1),
    'courses', coalesce((select jsonb_agg(jsonb_build_object('title', c.title,
                  'passed', (select count(distinct s.task_id) from submissions s join tasks t on t.id = s.task_id
                             join levels l on l.id = t.level_id where s.user_id = p.id and s.passed and l.course_id = c.id)))
                from course_enrollments e join courses c on c.id = e.course_id where e.user_id = p.id), '[]'::jsonb)
  )
  from profiles p where p.id = p_student;
$$;
revoke all on function public.student_progress(uuid) from public, anon, authenticated;

create or replace function public.my_children_progress()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(public.student_progress(l.student_id) order by l.created_at), '[]'::jsonb)
  from parent_links l where l.parent_id = auth.uid();
$$;
revoke all on function public.my_children_progress() from public, anon;
grant execute on function public.my_children_progress() to authenticated;
grant execute on function public.link_child(text) to authenticated;
revoke all on function public.link_child(text) from public, anon;
grant execute on function public.new_parent_code() to authenticated;
revoke all on function public.new_parent_code() from public, anon;

-- The student sees which parents follow them (names only).
create or replace function public.my_parents()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('parent_id', p.id,
           'name', coalesce(nullif(btrim(p.full_name), ''), split_part(p.email, '@', 1)), 'since', l.created_at)), '[]'::jsonb)
  from parent_links l join profiles p on p.id = l.parent_id where l.student_id = auth.uid();
$$;
revoke all on function public.my_parents() from public, anon;
grant execute on function public.my_parents() to authenticated;

-- Weekly report: to the parent email a student entered, and to every
-- linked parent account. Run weekly by pg_cron (see the header).
create or replace function public.queue_parent_reports()
returns int
language plpgsql security definer
set search_path = public
as $$
declare
  r record;
  v_prog jsonb;
  n int := 0;
  v_to text;
begin
  for r in
    select p.id, p.parent_email
    from profiles p
    where p.parent_reports
      and (p.parent_reported_at is null or p.parent_reported_at < now() - interval '6 days')
      and (p.parent_email is not null or exists (select 1 from parent_links l where l.student_id = p.id))
  loop
    v_prog := public.student_progress(r.id);
    for v_to in
      select distinct e from (
        select r.parent_email as e
        union all
        select pp.email from parent_links l join profiles pp on pp.id = l.parent_id where l.student_id = r.id
      ) x where e is not null
    loop
      perform public.queue_email(v_to, 'parent_report', v_prog);
      n := n + 1;
    end loop;
    update profiles set parent_reported_at = now() where id = r.id;
  end loop;
  return n;
end;
$$;
revoke all on function public.queue_parent_reports() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 4. SCHOOLS
-- ---------------------------------------------------------------------
create table if not exists school_requests (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null default 'demo' check (kind in ('demo', 'pilot', 'quote', 'question')),
  name        text not null check (length(name) between 2 and 120),
  role        text check (length(role) <= 80),
  school      text check (length(school) <= 160),
  city        text check (length(city) <= 80),
  phone       text check (phone is null or phone ~ '^\+?[0-9 ()-]{6,20}$'),
  email       text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  students    int check (students is null or students between 1 and 100000),
  message     text check (length(message) <= 2000),
  lang        text not null default 'en',
  status      text not null default 'new' check (status in ('new', 'contacted', 'pilot', 'won', 'lost')),
  licence_id  uuid references school_licences(id) on delete set null,
  admin_note  text,
  created_by  uuid references profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  check (phone is not null or email is not null)
);
create index if not exists school_requests_status_idx on school_requests(status, created_at desc);
alter table school_requests enable row level security;
drop policy if exists "Admins read school requests" on school_requests;
create policy "Admins read school requests" on school_requests for select using (public.is_admin() or created_by = auth.uid());
drop policy if exists "Admins update school requests" on school_requests;
create policy "Admins update school requests" on school_requests for update using (public.is_admin()) with check (public.is_admin());

-- Visitors and members send the form through this (no direct insert).
create or replace function public.submit_school_request(p jsonb)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_email text := nullif(lower(btrim(coalesce(p->>'email', ''))), '');
  v_phone text := nullif(btrim(coalesce(p->>'phone', '')), '');
begin
  if v_email is null and v_phone is null then raise exception 'Please give a phone number or an email'; end if;
  if (select count(*) from school_requests
      where created_at > now() - interval '1 day'
        and (email = v_email or phone = v_phone)) >= 3 then
    raise exception 'We already have your request. We will contact you soon.';
  end if;
  if (select count(*) from school_requests where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Too many requests right now. Please try again later or message us on WhatsApp.';
  end if;
  insert into school_requests (kind, name, role, school, city, phone, email, students, message, lang, created_by)
  values (
    case when p->>'kind' in ('demo','pilot','quote','question') then p->>'kind' else 'demo' end,
    btrim(coalesce(p->>'name', '')),
    nullif(btrim(coalesce(p->>'role', '')), ''),
    nullif(btrim(coalesce(p->>'school', '')), ''),
    nullif(btrim(coalesce(p->>'city', '')), ''),
    v_phone, v_email,
    case when coalesce(p->>'students', '') ~ '^[0-9]{1,6}$' then (p->>'students')::int end,
    nullif(btrim(coalesce(p->>'message', '')), ''),
    case when p->>'lang' = 'bn' then 'bn' else 'en' end,
    auth.uid()
  ) returning id into v_id;
  perform public.queue_admin_email('admin_school_request', (
    select jsonb_build_object('kind', r.kind, 'name', r.name, 'school', coalesce(r.school, ''), 'phone', coalesce(r.phone, ''),
      'email', coalesce(r.email, ''), 'students', coalesce(r.students::text, ''), 'message', coalesce(r.message, ''))
    from school_requests r where r.id = v_id));
  return v_id;
end;
$$;
revoke all on function public.submit_school_request(jsonb) from public;
grant execute on function public.submit_school_request(jsonb) to anon, authenticated;

-- Admins (not only the super admin) manage school licences.
drop policy if exists "Super admin edits licences" on school_licences;
drop policy if exists "Admins edit licences" on school_licences;
create policy "Admins edit licences" on school_licences for all
  using (public.is_admin()) with check (public.is_admin());

-- Start a free pilot from a request: a licence on the school plan for
-- p_days days, managed by the person with p_owner_email (if they have an
-- account; otherwise the admin sets the owner later).
create or replace function public.start_school_pilot(p_request uuid, p_seats int, p_days int default 30, p_owner_email text default null)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_req school_requests%rowtype;
  v_plan uuid;
  v_owner uuid;
  v_lic school_licences%rowtype;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select * into v_req from school_requests where id = p_request for update;
  if not found then raise exception 'Request not found'; end if;
  if v_req.licence_id is not null then raise exception 'This request already has a licence'; end if;
  if coalesce(p_seats, 0) < 1 or p_seats > 2000 then raise exception 'Seats must be between 1 and 2000'; end if;
  if coalesce(p_days, 0) < 1 or p_days > 120 then raise exception 'A pilot runs 1 to 120 days'; end if;
  select id into v_plan from billing_plans where kind = 'school' and is_active order by sort_order limit 1;
  if v_plan is null then raise exception 'There is no active school plan'; end if;
  select id into v_owner from profiles
    where lower(email) = lower(btrim(coalesce(nullif(p_owner_email, ''), v_req.email, ''))) limit 1;
  insert into school_licences (name, owner_id, plan_id, seats, ends_at, amount, currency, note, created_by)
  values (coalesce(nullif(v_req.school, ''), v_req.name) || ' (pilot)', v_owner, v_plan, p_seats,
          now() + make_interval(days => p_days), 0, 'BDT', 'Pilot from request ' || v_req.id, auth.uid())
  returning * into v_lic;
  update school_requests set status = 'pilot', licence_id = v_lic.id where id = v_req.id;
  if v_owner is not null then
    update profiles set account_type = case when account_type = 'student' then 'teacher' else account_type end where id = v_owner;
  end if;
  return jsonb_build_object('licence_id', v_lic.id, 'join_code', v_lic.join_code, 'owner_found', v_owner is not null,
                            'ends_at', v_lic.ends_at);
end;
$$;
revoke all on function public.start_school_pilot(uuid, int, int, text) from public, anon;
grant execute on function public.start_school_pilot(uuid, int, int, text) to authenticated;

-- Progress of every seat holder, for the licence owner's export.
create or replace function public.licence_progress(p_licence uuid)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
begin
  if not (public.is_admin() or exists (select 1 from school_licences where id = p_licence and owner_id = auth.uid())) then
    raise exception 'Only the licence manager can see this';
  end if;
  return coalesce((select jsonb_agg(public.student_progress(s.user_id) || jsonb_build_object(
            'email', p.email, 'joined_at', s.joined_at) order by s.joined_at)
          from licence_seats s join profiles p on p.id = s.user_id where s.licence_id = p_licence), '[]'::jsonb);
end;
$$;
revoke all on function public.licence_progress(uuid) from public, anon;
grant execute on function public.licence_progress(uuid) to authenticated;

-- Joining a school no longer waits for approval (accounts are approved).


-- ---------------------------------------------------------------------
-- 5. REFERRAL PARTNERS
-- ---------------------------------------------------------------------
create table if not exists partners (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z0-9_-]{3,24}$'),
  name        text not null,
  kind        text not null default 'teacher' check (kind in ('teacher', 'club', 'school', 'coaching', 'influencer', 'other')),
  user_id     uuid references profiles(id) on delete set null,   -- partner's own account, so they see their numbers
  phone       text,
  coupon_code text,                                                -- optional coupon they hand out
  commission  text,                                                -- what we agreed, in words
  note        text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);
alter table partners enable row level security;
drop policy if exists "Admins manage partners" on partners;
create policy "Admins manage partners" on partners for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Partner reads own row" on partners;
create policy "Partner reads own row" on partners for select using (user_id = auth.uid());

create or replace function public.partner_numbers(p_code text)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  with refs as (select id from profiles where referred_by = upper(p_code))
  select jsonb_build_object(
    'code', upper(p_code),
    'signups', (select count(*) from refs),
    'signups_30d', (select count(*) from profiles where referred_by = upper(p_code) and created_at > now() - interval '30 days'),
    'trials', (select count(distinct m.user_id) from memberships m join refs r on r.id = m.user_id where m.source = 'trial'),
    'paying', (select count(distinct m.user_id) from memberships m join refs r on r.id = m.user_id
               where m.source = 'payment' and m.status = 'active' and (m.ends_at is null or m.ends_at > now())),
    'paid_ever', (select count(distinct pr.user_id) from payment_requests pr join refs r on r.id = pr.user_id where pr.status = 'approved'),
    'revenue_bdt', coalesce((select sum(pr.amount) from payment_requests pr join refs r on r.id = pr.user_id
                    where pr.status = 'approved' and pr.currency = 'BDT'), 0),
    'coupon_uses', coalesce((select count(*) from coupon_redemptions cr join coupons c on c.id = cr.coupon_id
                    join partners pa on upper(pa.code) = upper(p_code) where upper(c.code) = upper(pa.coupon_code)), 0)
  );
$$;
revoke all on function public.partner_numbers(text) from public, anon, authenticated;

create or replace function public.partner_stats()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(to_jsonb(pa) || public.partner_numbers(pa.code) order by pa.created_at desc) from partners pa), '[]'::jsonb);
end;
$$;
revoke all on function public.partner_stats() from public, anon;
grant execute on function public.partner_stats() to authenticated;

create or replace function public.my_referral_stats()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', pa.name, 'code', pa.code, 'coupon_code', pa.coupon_code)
           || public.partner_numbers(pa.code)), '[]'::jsonb)
  from partners pa where pa.user_id = auth.uid() and pa.is_active;
$$;
revoke all on function public.my_referral_stats() from public, anon;
grant execute on function public.my_referral_stats() to authenticated;


-- ---------------------------------------------------------------------
-- 6. ANALYTICS
-- ---------------------------------------------------------------------
create table if not exists analytics_events (
  id          bigserial primary key,
  at          timestamptz not null default now(),
  name        text not null,
  anon_id     text,
  user_id     uuid references profiles(id) on delete set null,
  path        text,
  props       jsonb not null default '{}'::jsonb,
  utm         jsonb not null default '{}'::jsonb,
  ref_code    text,
  lang        text
);
create index if not exists analytics_events_at_idx on analytics_events(at desc, name);
create index if not exists analytics_events_anon_idx on analytics_events(anon_id, at);
alter table analytics_events enable row level security;
drop policy if exists "Admins read analytics" on analytics_events;
create policy "Admins read analytics" on analytics_events for select using (public.is_admin());

create or replace function public.track_event(p_name text, p_anon text, p_path text default null,
  p_props jsonb default '{}'::jsonb, p_utm jsonb default '{}'::jsonb, p_ref text default null, p_lang text default null)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if p_name not in ('page_view', 'landing_view', 'try_view', 'try_robot', 'try_code', 'try_data', 'try_quiz',
                    'signup_view', 'signup_done', 'trial_started', 'pricing_view', 'checkout_view',
                    'payment_submitted', 'school_form_sent', 'contact_click', 'lang_switch', 'parent_linked') then
    return;
  end if;
  if length(coalesce(p_anon, '')) > 64 or pg_column_size(coalesce(p_props, '{}'::jsonb)) > 2000
     or pg_column_size(coalesce(p_utm, '{}'::jsonb)) > 1000 then
    return;
  end if;
  -- a light flood guard per visitor
  if p_anon is not null and (select count(*) from analytics_events where anon_id = p_anon and at > now() - interval '1 minute') > 60 then
    return;
  end if;
  insert into analytics_events (name, anon_id, user_id, path, props, utm, ref_code, lang)
  values (p_name, p_anon, auth.uid(), left(p_path, 300), coalesce(p_props, '{}'::jsonb), coalesce(p_utm, '{}'::jsonb),
          nullif(upper(left(btrim(coalesce(p_ref, '')), 24)), ''), case when p_lang in ('en','bn') then p_lang end);
end;
$$;
revoke all on function public.track_event(text, text, text, jsonb, jsonb, text, text) from public;
grant execute on function public.track_event(text, text, text, jsonb, jsonb, text, text) to anon, authenticated;

-- The funnel by segment (account type) for the last p_days days. Sign-ups,
-- trials and payments come from the real tables; visits from events.
create or replace function public.analytics_funnel(p_days int default 30)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_from timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return jsonb_build_object(
    'days', p_days,
    'visitors', (select count(distinct anon_id) from analytics_events where at >= v_from and name in ('landing_view', 'page_view')),
    'try_visitors', (select count(distinct anon_id) from analytics_events where at >= v_from and name like 'try_%'),
    'school_forms', (select count(*) from school_requests where created_at >= v_from),
    'segments', coalesce((
      select jsonb_agg(row_to_json(s) order by s.signups desc) from (
        select p.account_type as segment,
               count(*) as signups,
               count(*) filter (where exists (select 1 from memberships m where m.user_id = p.id and m.source = 'trial')) as trials,
               count(*) filter (where exists (select 1 from payment_requests r where r.user_id = p.id)) as paid_tries,
               count(*) filter (where exists (select 1 from payment_requests r where r.user_id = p.id and r.status = 'approved')) as paying,
               count(*) filter (where exists (select 1 from memberships m where m.user_id = p.id and m.source = 'payment' and m.billing_interval = 'year')) as yearly
        from profiles p where p.created_at >= v_from and p.role = 'student'
        group by p.account_type) s), '[]'::jsonb),
    'sources', coalesce((
      select jsonb_agg(row_to_json(s) order by s.visitors desc) from (
        select coalesce(nullif(utm->>'source', ''), case when ref_code is not null then 'partner:' || ref_code else 'direct' end) as source,
               count(distinct anon_id) as visitors,
               count(*) filter (where name = 'signup_done') as signups
        from analytics_events where at >= v_from
        group by 1 order by 2 desc limit 20) s), '[]'::jsonb),
    'languages', coalesce((select jsonb_object_agg(preferred_lang, n) from
        (select preferred_lang, count(*) n from profiles where created_at >= v_from group by 1) l), '{}'::jsonb)
  );
end;
$$;
revoke all on function public.analytics_funnel(int) from public, anon;
grant execute on function public.analytics_funnel(int) to authenticated;


-- ---------------------------------------------------------------------
-- 7. SITE SETTINGS
-- ---------------------------------------------------------------------
insert into site_settings (category, setting_key, setting_value, setting_type, label, description, sort_order)
values
  ('footer', 'contact_whatsapp', '8801722200248', 'text', 'WhatsApp number',
   'Country code and number, digits only (for example 8801XXXXXXXXX). Shown on the home, pricing and school pages.', 41),
  ('footer', 'contact_phone', '', 'text', 'Phone number (optional)', 'Shown beside WhatsApp if set.', 42),
  ('general', 'meta_pixel_id', '', 'text', 'Meta (Facebook) Pixel ID',
   'Only loads for visitors who accept analytics cookies. Leave empty to turn it off.', 90),
  ('general', 'ga_measurement_id', '', 'text', 'Google Analytics 4 ID (G-...)',
   'Only loads for visitors who accept analytics cookies. Leave empty to turn it off.', 91)
on conflict (setting_key) do nothing;
