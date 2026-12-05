-- =====================================================================
-- 0028 — Subscriptions: plans, features, custom packages, coupons,
--        trials, grants, school licences, and server-side checks.
--
-- Plan of record: docs/SUBSCRIPTIONS_PLAN.md.
-- Run the whole file once in the Supabase SQL editor. Safe to re-run
-- (catalog seed rows are only inserted when missing).
--
--  1. Catalog: billing_features, billing_plans, billing_plan_features,
--     billing_settings (one row).
--  2. Members: memberships (what a member has, with a snapshot of the
--     features and limits bought), school_licences, licence_seats,
--     coupons, coupon_redemptions.
--  3. Access: has_feature(), billing_limit(), my_entitlements().
--     Staff (teacher, admin, super admin) always have everything.
--  4. Server checks: task_open_to() needs "courses"; sandbox runs,
--     projects and live classes follow the plan's limits; certificates
--     are free on plans that include "certificates".
--  5. Buying: quote_subscription() prices a plan or custom package,
--     submit_subscription_payment() sends it for manual confirmation
--     (or activates it at once when a coupon makes it free), and
--     review_payment_request() activates it when an admin confirms.
--  6. Member actions: start_trial, cancel / resume, join / leave a
--     school licence, claim an included certificate.
--  7. Admin actions: grant and end access (audit logged).
--  8. Renewal reminder emails: queue_renewal_reminders().
--  9. Existing paid members move to the new plans (Builder -> Pro,
--     Engineer -> All Access) with the same end date.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. CATALOG
-- ---------------------------------------------------------------------
create table if not exists billing_features (
  key              text primary key,
  name             text not null,
  description      text not null default '',
  icon             text not null default 'star',
  price_month_bdt  numeric(10,2),          -- custom package price; null = not sold on its own
  price_month_usd  numeric(10,2),
  custom_allowed   boolean not null default true,
  limits           jsonb not null default '{}'::jsonb,  -- limits this feature lifts, null value = unlimited
  sort_order       int not null default 0,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

create table if not exists billing_plans (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique,
  name             text not null,
  tagline          text not null default '',
  kind             text not null default 'bundle' check (kind in ('free', 'single', 'bundle', 'school')),
  price_month_bdt  numeric(10,2),
  price_year_bdt   numeric(10,2),
  price_month_usd  numeric(10,2),
  price_year_usd   numeric(10,2),
  limits           jsonb not null default '{}'::jsonb,  -- overrides the features' limits
  highlight        text,                                -- e.g. 'Most popular'
  accent_color     text not null default '#FF6B2B',
  legacy_name      text,                                -- old site_pricing_plans name it replaces
  is_public        boolean not null default true,
  is_active        boolean not null default true,
  sort_order       int not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists billing_plan_features (
  plan_id      uuid not null references billing_plans(id) on delete cascade,
  feature_key  text not null references billing_features(key) on delete cascade,
  primary key (plan_id, feature_key)
);

create table if not exists billing_settings (
  id                   boolean primary key default true check (id),
  custom_enabled       boolean not null default true,
  discount_2           numeric(5,2) not null default 10,   -- % off for 2 features
  discount_3           numeric(5,2) not null default 15,
  discount_4           numeric(5,2) not null default 20,   -- 4 or more
  custom_min_bdt       numeric(10,2) not null default 199,
  custom_min_usd       numeric(10,2) not null default 2,
  custom_max_features  int not null default 5,
  yearly_months        numeric(4,1) not null default 10,   -- yearly price = this many months
  usd_enabled          boolean not null default true,
  trial_enabled        boolean not null default true,
  trial_days           int not null default 7 check (trial_days between 1 and 60),
  trial_plan_id        uuid references billing_plans(id) on delete set null,
  grace_days           int not null default 3 check (grace_days between 0 and 30),
  updated_at           timestamptz not null default now()
);
insert into billing_settings (id) values (true) on conflict (id) do nothing;

alter table billing_features      enable row level security;
alter table billing_plans         enable row level security;
alter table billing_plan_features enable row level security;
alter table billing_settings      enable row level security;

-- Everyone (signed out too) may read the catalog: the pricing page is public.
drop policy if exists "Anyone reads features" on billing_features;
create policy "Anyone reads features" on billing_features for select using (true);
drop policy if exists "Anyone reads plans" on billing_plans;
create policy "Anyone reads plans" on billing_plans for select using (true);
drop policy if exists "Anyone reads plan features" on billing_plan_features;
create policy "Anyone reads plan features" on billing_plan_features for select using (true);
drop policy if exists "Anyone reads billing settings" on billing_settings;
create policy "Anyone reads billing settings" on billing_settings for select using (true);

-- Only the super admin edits the catalog.
drop policy if exists "Super admin edits features" on billing_features;
create policy "Super admin edits features" on billing_features for all
  using (public.is_super_admin()) with check (public.is_super_admin());
drop policy if exists "Super admin edits plans" on billing_plans;
create policy "Super admin edits plans" on billing_plans for all
  using (public.is_super_admin()) with check (public.is_super_admin());
drop policy if exists "Super admin edits plan features" on billing_plan_features;
create policy "Super admin edits plan features" on billing_plan_features for all
  using (public.is_super_admin()) with check (public.is_super_admin());
drop policy if exists "Super admin edits billing settings" on billing_settings;
create policy "Super admin edits billing settings" on billing_settings for update
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Seed features
insert into billing_features (key, name, description, icon, price_month_bdt, price_month_usd, custom_allowed, limits, sort_order) values
  ('courses',      'Courses',        'Every paid course module and graded task.',                          'book',     399, 4, true,  '{}', 1),
  ('code_lab',     'Code Lab',       'Code sandbox with up to 300 runs a day, unlimited projects, ZIP export.', 'code', 199, 2, true,  '{"code_runs_per_day": 300, "projects": null}', 2),
  ('data_lab',     'Data Lab',       'SQL, Sheets, Python and BI labs in the Learning Engine.',            'database', 299, 3, true,  '{}', 3),
  ('robot_lab',    'Robot Lab',      '3D robot arm, teach pendant, robot programs and lessons.',          'robot',    299, 3, true,  '{}', 4),
  ('live_classes', 'Live classes',   'Join every scheduled live class.',                                   'video',    149, 2, true,  '{"live_classes_per_month": null}', 5),
  ('certificates', 'Free certificates', 'Unlock every course certificate at no extra cost.',              'award',    null, null, false, '{}', 6),
  ('data_reader',  'Library reader', 'Read the Learning Engine books.',                                    'library',  null, null, false, '{}', 7)
on conflict (key) do nothing;

-- Seed plans
insert into billing_plans (slug, name, tagline, kind, price_month_bdt, price_year_bdt, price_month_usd, price_year_usd, limits, highlight, accent_color, legacy_name, is_public, sort_order) values
  ('free',         'Free',         'Start learning, no card needed',            'free',   0,   0,    0,  0,  '{"code_runs_per_day": 3, "projects": 1, "live_classes_per_month": 1}', null, '#A1A1AA', 'Explorer', true, 0),
  ('courses-pass', 'Courses',      'Every course, every graded task',           'single', 399, 3990, 4,  40, '{}', null, '#FF6B2B', null, true, 10),
  ('code-pass',    'Code Lab',     'Unlimited coding practice and projects',    'single', 199, 1990, 2,  20, '{}', null, '#22D3EE', null, true, 11),
  ('data-pass',    'Data Lab',     'SQL, Sheets, Python and BI labs',           'single', 299, 2990, 3,  30, '{}', null, '#A78BFA', null, true, 12),
  ('robot-pass',   'Robot Lab',    'The 3D robot arm lab and lessons',          'single', 299, 2990, 3,  30, '{}', null, '#34D399', null, true, 13),
  ('live-pass',    'Live classes', 'Join every live class',                     'single', 149, 1490, 2,  20, '{}', null, '#F472B6', null, true, 14),
  ('starter',      'Starter',      'Learn to code: courses plus Code Lab',      'bundle', 449, 4490, 5,  50, '{}', null, '#60A5FA', null, true, 20),
  ('pro',          'Pro',          'Courses, code, data and live classes',      'bundle', 649, 6490, 7,  70, '{}', 'Most popular', '#FF6B2B', 'Builder', true, 21),
  ('all-access',   'All Access',   'Everything, including Robot Lab and certificates', 'bundle', 899, 8990, 9, 90, '{}', 'Best value', '#FACC15', 'Engineer', true, 22),
  ('school',       'School',       'All Access for every student, per seat',    'school', null, 4788, null, 48, '{}', null, '#FACC15', 'Institution', true, 30)
on conflict (slug) do nothing;

insert into billing_plan_features (plan_id, feature_key)
select p.id, f.key
from billing_plans p
join (values
  ('free',         'data_reader'),
  ('courses-pass', 'courses'),
  ('code-pass',    'code_lab'),
  ('data-pass',    'data_lab'),
  ('robot-pass',   'robot_lab'),
  ('live-pass',    'live_classes'),
  ('starter',      'courses'), ('starter', 'code_lab'),
  ('pro',          'courses'), ('pro', 'code_lab'), ('pro', 'data_lab'), ('pro', 'live_classes'),
  ('all-access',   'courses'), ('all-access', 'code_lab'), ('all-access', 'data_lab'), ('all-access', 'robot_lab'),
  ('all-access',   'live_classes'), ('all-access', 'certificates'),
  ('school',       'courses'), ('school', 'code_lab'), ('school', 'data_lab'), ('school', 'robot_lab'),
  ('school',       'live_classes'), ('school', 'certificates')
) as m(slug, key) on m.slug = p.slug
join billing_features f on f.key = m.key
on conflict do nothing;

update billing_settings
set trial_plan_id = (select id from billing_plans where slug = 'all-access')
where trial_plan_id is null;


-- ---------------------------------------------------------------------
-- 2. MEMBERS
-- ---------------------------------------------------------------------
create table if not exists school_licences (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  owner_id    uuid references profiles(id) on delete set null,   -- the teacher or school admin who manages seats
  plan_id     uuid not null references billing_plans(id),
  seats       int not null check (seats > 0),
  join_code   text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
  starts_at   timestamptz not null default now(),
  ends_at     timestamptz not null,
  status      text not null default 'active' check (status in ('active', 'ended')),
  amount      numeric(12,2),
  currency    text not null default 'BDT' check (currency in ('BDT', 'USD')),
  note        text,
  created_by  uuid references profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists licence_seats (
  id          uuid primary key default gen_random_uuid(),
  licence_id  uuid not null references school_licences(id) on delete cascade,
  user_id     uuid not null references profiles(id) on delete cascade,
  joined_at   timestamptz not null default now(),
  unique (licence_id, user_id)
);
create index if not exists licence_seats_user_idx on licence_seats(user_id);

create table if not exists coupons (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null,
  description        text not null default '',
  percent_off        numeric(5,2) check (percent_off is null or (percent_off > 0 and percent_off <= 100)),
  amount_off_bdt     numeric(10,2) check (amount_off_bdt is null or amount_off_bdt > 0),
  amount_off_usd     numeric(10,2) check (amount_off_usd is null or amount_off_usd > 0),
  plan_ids           uuid[],          -- null = every plan
  allow_custom       boolean not null default true,
  intervals          text[],          -- null = monthly and yearly
  starts_at          timestamptz,
  ends_at            timestamptz,
  max_uses           int check (max_uses is null or max_uses > 0),
  max_uses_per_user  int not null default 1 check (max_uses_per_user > 0),
  is_active          boolean not null default true,
  created_at         timestamptz not null default now(),
  constraint coupons_has_discount check (percent_off is not null or amount_off_bdt is not null or amount_off_usd is not null)
);
create unique index if not exists coupons_code_unique on coupons (upper(code));

create table if not exists memberships (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references profiles(id) on delete cascade,
  source                text not null check (source in ('payment', 'trial', 'grant', 'legacy', 'coupon')),
  plan_id               uuid references billing_plans(id) on delete set null,   -- null = custom package
  name                  text not null,                    -- what the member sees, e.g. 'Pro' or 'Custom: Courses + Data Lab'
  features              text[] not null,                  -- snapshot of what was bought
  limits                jsonb not null default '{}'::jsonb,
  billing_interval      text not null default 'none' check (billing_interval in ('month', 'year', 'none')),
  currency              text check (currency in ('BDT', 'USD')),
  amount                numeric(12,2),                    -- what was paid for this term
  list_price            numeric(12,2),                    -- the term's price before coupon and credit (used for upgrade credit)
  starts_at             timestamptz not null default now(),
  ends_at               timestamptz,                      -- null = no end
  status                text not null default 'active' check (status in ('active', 'ended')),
  cancel_at_period_end  boolean not null default false,
  payment_request_id    uuid references payment_requests(id) on delete set null,
  granted_by            uuid references profiles(id) on delete set null,
  note                  text,
  reminded_7_at         timestamptz,
  reminded_1_at         timestamptz,
  ended_at              timestamptz,
  created_at            timestamptz not null default now()
);
create index if not exists memberships_user_idx on memberships(user_id, status, ends_at);

create table if not exists coupon_redemptions (
  id                  uuid primary key default gen_random_uuid(),
  coupon_id           uuid not null references coupons(id) on delete cascade,
  user_id             uuid not null references profiles(id) on delete cascade,
  payment_request_id  uuid references payment_requests(id) on delete cascade,
  membership_id       uuid references memberships(id) on delete set null,
  amount_off          numeric(12,2) not null default 0,
  currency            text,
  created_at          timestamptz not null default now()
);
create index if not exists coupon_redemptions_coupon_idx on coupon_redemptions(coupon_id, user_id);

-- payment_requests learns a third kind: 'subscription'
alter table payment_requests add column if not exists plan_id uuid references billing_plans(id) on delete set null;
alter table payment_requests add column if not exists custom_features text[];
alter table payment_requests add column if not exists billing_interval text;
alter table payment_requests add column if not exists coupon_id uuid references coupons(id) on delete set null;
alter table payment_requests add column if not exists quote jsonb;
alter table payment_requests drop constraint if exists payment_requests_kind_check;
alter table payment_requests add constraint payment_requests_kind_check
  check (kind in ('plan', 'certificate', 'subscription'));
alter table payment_requests drop constraint if exists payment_requests_item;
alter table payment_requests add constraint payment_requests_item check (
  (kind = 'plan' and plan_name is not null)
  or (kind = 'certificate' and course_id is not null)
  or (kind = 'subscription' and plan_name is not null and billing_interval in ('month', 'year'))
);
alter table payment_requests drop constraint if exists payment_requests_currency_check;
alter table payment_requests add constraint payment_requests_currency_check check (currency in ('BDT', 'USD'));

alter table payments add column if not exists membership_id uuid references memberships(id) on delete set null;

alter table school_licences   enable row level security;
alter table licence_seats     enable row level security;
alter table coupons           enable row level security;
alter table coupon_redemptions enable row level security;
alter table memberships       enable row level security;

drop policy if exists "Members read own memberships" on memberships;
create policy "Members read own memberships" on memberships for select
  using (auth.uid() = user_id or public.is_admin());
-- No write policies: memberships change only through the functions below.

drop policy if exists "Admins read coupons" on coupons;
create policy "Admins read coupons" on coupons for select using (public.is_admin());
drop policy if exists "Super admin edits coupons" on coupons;
create policy "Super admin edits coupons" on coupons for all
  using (public.is_super_admin()) with check (public.is_super_admin());

drop policy if exists "Read own or all redemptions" on coupon_redemptions;
create policy "Read own or all redemptions" on coupon_redemptions for select
  using (auth.uid() = user_id or public.is_admin());

-- Helpers (security definer) so these policies never recurse into each other.
create or replace function public.billing_owns_licence(p_licence uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from school_licences where id = p_licence and owner_id = auth.uid()) $$;
create or replace function public.billing_has_seat(p_licence uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from licence_seats where licence_id = p_licence and user_id = auth.uid()) $$;
create or replace function public.billing_is_my_seat_holder(p_user uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from licence_seats s join school_licences l on l.id = s.licence_id
                     where s.user_id = p_user and l.owner_id = auth.uid()) $$;
revoke all on function public.billing_owns_licence(uuid) from public, anon;
revoke all on function public.billing_has_seat(uuid) from public, anon;
revoke all on function public.billing_is_my_seat_holder(uuid) from public, anon;
grant execute on function public.billing_owns_licence(uuid) to authenticated;
grant execute on function public.billing_has_seat(uuid) to authenticated;
grant execute on function public.billing_is_my_seat_holder(uuid) to authenticated;

drop policy if exists "Read licences" on school_licences;
create policy "Read licences" on school_licences for select
  using (
    public.is_admin()
    or owner_id = auth.uid()
    or public.billing_has_seat(id)
  );
drop policy if exists "Super admin edits licences" on school_licences;
create policy "Super admin edits licences" on school_licences for all
  using (public.is_super_admin()) with check (public.is_super_admin());

drop policy if exists "Read seats" on licence_seats;
create policy "Read seats" on licence_seats for select
  using (
    auth.uid() = user_id
    or public.is_admin()
    or public.billing_owns_licence(licence_id)
  );
-- Seats change only through join_licence / leave_licence / remove_licence_seat.

-- Licence owners must be able to see their seat holders' names.
drop policy if exists "Licence owners view seat holders" on profiles;
create policy "Licence owners view seat holders" on profiles for select
  using (public.billing_is_my_seat_holder(id));


-- ---------------------------------------------------------------------
-- 3. ACCESS
-- ---------------------------------------------------------------------

-- Is this role staff (teachers and admins get everything)?
create or replace function public.billing_is_staff(p_user uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from profiles where id = p_user and role in ('teacher', 'admin', 'super_admin'));
$$;

-- Memberships that give access right now (paid ones keep working for
-- the grace period after they end).
create or replace function public.billing_live_memberships(p_user uuid)
returns setof memberships
language sql stable security definer
set search_path = public
as $$
  select m.*
  from memberships m
  cross join billing_settings s
  where m.user_id = p_user
    and m.status = 'active'
    and m.starts_at <= now()
    and (
      m.ends_at is null
      or m.ends_at + case when m.source in ('payment', 'legacy') then make_interval(days => s.grace_days) else interval '0' end > now()
    );
$$;

-- Every feature key a member has now, from all sources.
create or replace function public.billing_features_of(p_user uuid)
returns text[]
language sql stable security definer
set search_path = public
as $$
  select coalesce(array_agg(distinct k order by k), '{}')
  from (
    select pf.feature_key as k
    from billing_plans p join billing_plan_features pf on pf.plan_id = p.id
    where p.kind = 'free' and p.is_active
    union all
    select unnest(m.features) from public.billing_live_memberships(p_user) m
    union all
    select pf.feature_key
    from licence_seats ls
    join school_licences l on l.id = ls.licence_id
    join billing_plan_features pf on pf.plan_id = l.plan_id
    where ls.user_id = p_user and l.status = 'active' and l.starts_at <= now() and l.ends_at > now()
  ) x;
$$;

create or replace function public.has_feature(p_user uuid, p_key text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select p_user is not null and (
    public.billing_is_staff(p_user)
    or p_key = any(public.billing_features_of(p_user))
  );
$$;

-- A limit for a member: null = unlimited.
-- Sources that set the key: any null wins (unlimited), else the highest number.
-- No source sets it: the free plan's value; not there either: unlimited.
create or replace function public.billing_limit(p_user uuid, p_key text)
returns int
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_vals   jsonb[] := '{}';
  v_val    jsonb;
  v_best   int;
  v_any    boolean := false;
begin
  if public.billing_is_staff(p_user) then
    return null;
  end if;

  -- memberships: their own snapshot
  for v_val in
    select m.limits -> p_key from public.billing_live_memberships(p_user) m where m.limits ? p_key
  loop
    v_vals := v_vals || v_val;
  end loop;

  -- school seats: the plan's features' limits, then the plan's own
  for v_val in
    select coalesce(
             case when l_plan.limits ? p_key then l_plan.limits -> p_key end,
             f.limits -> p_key)
    from licence_seats ls
    join school_licences l on l.id = ls.licence_id
    join billing_plans l_plan on l_plan.id = l.plan_id
    join billing_plan_features pf on pf.plan_id = l.plan_id
    join billing_features f on f.key = pf.feature_key
    where ls.user_id = p_user and l.status = 'active' and l.starts_at <= now() and l.ends_at > now()
      and (l_plan.limits ? p_key or f.limits ? p_key)
  loop
    v_vals := v_vals || v_val;
  end loop;

  foreach v_val in array v_vals loop
    v_any := true;
    if v_val is null or jsonb_typeof(v_val) = 'null' then
      return null;
    end if;
    v_best := greatest(coalesce(v_best, 0), (v_val #>> '{}')::int);
  end loop;
  if v_any then
    return v_best;
  end if;

  select (p.limits ->> p_key)::int into v_best
  from billing_plans p where p.kind = 'free' and p.is_active and p.limits ? p_key
  order by p.sort_order limit 1;
  return v_best;  -- null when the free plan doesn't set it
end;
$$;

-- The limits a new membership gets: the features' limits, with the
-- plan's own limits on top.
create or replace function public.billing_limits_for(p_features text[], p_plan uuid)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_out jsonb := '{}'::jsonb;
  r record;
begin
  for r in select limits from billing_features where key = any(p_features) loop
    v_out := v_out || r.limits;
  end loop;
  if p_plan is not null then
    select v_out || coalesce(limits, '{}'::jsonb) into v_out from billing_plans where id = p_plan;
  end if;
  return v_out;
end;
$$;

-- Everything the screens need, in one call.
create or replace function public.my_entitlements()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_set   billing_settings%rowtype;
  v_keys  text[];
  v_lims  jsonb := '{}'::jsonb;
  k       text;
begin
  if v_uid is null then
    return jsonb_build_object('signed_in', false);
  end if;
  select * into v_set from billing_settings where id;

  select coalesce(array_agg(distinct key), '{}') into v_keys
  from (
    select jsonb_object_keys(limits) as key from billing_features
    union select jsonb_object_keys(limits) from billing_plans
  ) x;
  foreach k in array v_keys loop
    v_lims := v_lims || jsonb_build_object(k, public.billing_limit(v_uid, k));
  end loop;

  return jsonb_build_object(
    'signed_in', true,
    'is_staff', public.billing_is_staff(v_uid),
    'features', case when public.billing_is_staff(v_uid)
                  then (select to_jsonb(coalesce(array_agg(key), '{}')) from billing_features)
                  else to_jsonb(public.billing_features_of(v_uid)) end,
    'limits', v_lims,
    'memberships', coalesce((
      select jsonb_agg(to_jsonb(m) - 'reminded_7_at' - 'reminded_1_at' order by m.starts_at)
      from memberships m
      where m.user_id = v_uid and m.status = 'active'
        and (m.ends_at is null or m.ends_at + make_interval(days => v_set.grace_days) > now())
    ), '[]'::jsonb),
    'licences', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'ends_at', l.ends_at,
                                          'plan', p.name, 'joined_at', ls.joined_at))
      from licence_seats ls join school_licences l on l.id = ls.licence_id
      join billing_plans p on p.id = l.plan_id
      where ls.user_id = v_uid and l.status = 'active' and l.ends_at > now()
    ), '[]'::jsonb),
    'trial', jsonb_build_object(
      'enabled', v_set.trial_enabled,
      'days', v_set.trial_days,
      'used', exists (select 1 from memberships where user_id = v_uid and source = 'trial'),
      'plan', (select name from billing_plans where id = v_set.trial_plan_id)
    ),
    'grace_days', v_set.grace_days,
    'today_code_runs', (select count(*) from sandbox_runs where user_id = v_uid and created_at >= date_trunc('day', now())),
    'projects', (select count(*) from projects where user_id = v_uid)
  );
end;
$$;

revoke all on function public.billing_is_staff(uuid) from public, anon, authenticated;
revoke all on function public.billing_live_memberships(uuid) from public, anon, authenticated;
revoke all on function public.billing_features_of(uuid) from public, anon, authenticated;
revoke all on function public.has_feature(uuid, text) from public, anon, authenticated;
revoke all on function public.billing_limit(uuid, text) from public, anon, authenticated;
revoke all on function public.billing_limits_for(text[], uuid) from public, anon, authenticated;
grant execute on function public.has_feature(uuid, text) to service_role;
revoke all on function public.my_entitlements() from public, anon;
grant execute on function public.my_entitlements() to authenticated;


-- ---------------------------------------------------------------------
-- 4. SERVER CHECKS
-- ---------------------------------------------------------------------

-- 4a. Graded tasks: paid modules need "courses".
create or replace function public.task_open_to(p_user uuid, p_task uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select
    public.has_feature(p_user, 'courses')
    or exists (
      select 1 from tasks t
      join levels l on l.id = t.level_id
      join courses c on c.id = l.course_id
      where t.id = p_task and c.is_free
    )
    or exists (
      select 1 from module_tasks mt
      join course_modules cm on cm.id = mt.module_id
      join courses c on c.id = cm.course_id
      where mt.task_id = p_task and (cm.is_free or c.is_free)
    )
    or not exists (select 1 from module_tasks where task_id = p_task);
$$;
revoke all on function public.task_open_to(uuid, uuid) from public, anon, authenticated;
grant execute on function public.task_open_to(uuid, uuid) to service_role;

-- 4b. Code runs a day.
create or replace function public.register_sandbox_run()
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_limit int;
  v_used  int := 0;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  v_limit := public.billing_limit(v_uid, 'code_runs_per_day');

  select count(*) into v_used
  from sandbox_runs
  where user_id = v_uid and created_at >= date_trunc('day', now());

  if v_limit is not null and v_used >= v_limit then
    return jsonb_build_object('allowed', false, 'unlimited', false,
                              'used', v_used, 'limit', v_limit, 'remaining', 0);
  end if;

  insert into sandbox_runs (user_id) values (v_uid);

  if v_limit is null then
    return jsonb_build_object('allowed', true, 'unlimited', true, 'used', v_used + 1, 'limit', -1, 'remaining', -1);
  end if;
  return jsonb_build_object('allowed', true, 'unlimited', false, 'used', v_used + 1,
                            'limit', v_limit, 'remaining', greatest(0, v_limit - v_used - 1));
end;
$$;
revoke all on function public.register_sandbox_run() from public, anon;
grant execute on function public.register_sandbox_run() to authenticated;

-- 4c. Number of projects.
create or replace function public.billing_check_project_limit()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_limit int := public.billing_limit(new.user_id, 'projects');
begin
  if v_limit is not null
     and (select count(*) from projects where user_id = new.user_id) >= v_limit then
    raise exception 'Your plan allows % project(s). Upgrade to Code Lab for unlimited projects.', v_limit
      using errcode = 'P0001', hint = 'upgrade:code_lab';
  end if;
  return new;
end;
$$;
drop trigger if exists billing_project_limit on projects;
create trigger billing_project_limit
  before insert on projects
  for each row execute function public.billing_check_project_limit();

-- 4d. Live classes joined per month (hosts and staff are never limited).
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
drop trigger if exists billing_live_class_limit on class_attendance;
create trigger billing_live_class_limit
  before insert on class_attendance
  for each row execute function public.billing_check_live_class_limit();

-- 4e. Certificates included in the plan.
create or replace function public.claim_included_certificate(p_course_id uuid)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Sign in first'; end if;
  if not public.has_feature(v_uid, 'certificates') then
    raise exception 'Your plan does not include free certificates';
  end if;
  update certificates set locked = false, unlocked_at = now()
  where user_id = v_uid and course_id = p_course_id and locked;
  if not found then
    raise exception 'There is no locked certificate for this course';
  end if;
  insert into audit_log (actor_id, action, target_user_id, details)
  values (v_uid, 'certificate_claimed_with_plan', v_uid, jsonb_build_object('course_id', p_course_id));
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.claim_included_certificate(uuid) from public, anon;
grant execute on function public.claim_included_certificate(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- 5. BUYING
-- ---------------------------------------------------------------------

-- The paid membership a new purchase would replace (latest end date).
create or replace function public.billing_current_paid(p_user uuid)
returns memberships
language sql stable security definer
set search_path = public
as $$
  select m.* from memberships m
  where m.user_id = p_user and m.status = 'active'
    and m.source in ('payment', 'legacy', 'coupon')
    and m.ends_at is not null and m.ends_at > now()
  order by m.ends_at desc
  limit 1;
$$;
revoke all on function public.billing_current_paid(uuid) from public, anon, authenticated;

-- Price a plan or a custom package for the signed-in member.
--   p_plan_id null = custom package from p_features.
create or replace function public.quote_subscription(
  p_plan_id   uuid,
  p_features  text[],
  p_interval  text,
  p_currency  text,
  p_coupon    text default null
)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_set       billing_settings%rowtype;
  v_plan      billing_plans%rowtype;
  v_cur       text := upper(coalesce(p_currency, 'BDT'));
  v_feats     text[];
  v_name      text;
  v_count     int;
  v_sum       numeric := 0;
  v_pct       numeric := 0;
  v_month     numeric;
  v_list      numeric;
  v_bundle_off numeric := 0;
  v_coupon    coupons%rowtype;
  v_coupon_off numeric := 0;
  v_coupon_msg text;
  v_used      int;
  v_cur_m     memberships%rowtype;
  v_credit    numeric := 0;
  v_change    text := 'new';
  v_starts    timestamptz := now();
  v_ends      timestamptz;
  v_new_rate  numeric;
  v_old_rate  numeric;
  v_total     numeric;
  v_suggest   jsonb;
  v_dec       int;
  f           record;
begin
  select * into v_set from billing_settings where id;
  if p_interval not in ('month', 'year') then
    raise exception 'Choose monthly or yearly billing';
  end if;
  if v_cur not in ('BDT', 'USD') then
    raise exception 'Unknown currency';
  end if;
  if v_cur = 'USD' and not v_set.usd_enabled then
    raise exception 'Paying in USD is not available right now';
  end if;
  v_dec := case when v_cur = 'BDT' then 0 else 2 end;

  if p_plan_id is not null then
    select * into v_plan from billing_plans where id = p_plan_id and is_active;
    if not found or v_plan.kind not in ('single', 'bundle') or not v_plan.is_public then
      raise exception 'That plan is not available';
    end if;
    v_list := case
      when v_cur = 'BDT' and p_interval = 'month' then v_plan.price_month_bdt
      when v_cur = 'BDT' then v_plan.price_year_bdt
      when p_interval = 'month' then v_plan.price_month_usd
      else v_plan.price_year_usd end;
    if v_list is null or v_list <= 0 then
      raise exception 'This plan has no % % price', case when p_interval = 'month' then 'monthly' else 'yearly' end, v_cur;
    end if;
    select coalesce(array_agg(feature_key order by feature_key), '{}') into v_feats
    from billing_plan_features where plan_id = v_plan.id;
    v_name := v_plan.name;
  else
    if not v_set.custom_enabled then
      raise exception 'Custom packages are not available right now';
    end if;
    select coalesce(array_agg(distinct x order by x), '{}') into v_feats from unnest(coalesce(p_features, '{}')) x;
    v_count := coalesce(array_length(v_feats, 1), 0);
    if v_count = 0 then
      raise exception 'Pick at least one feature';
    end if;
    if v_count > v_set.custom_max_features then
      raise exception 'A custom package can have up to % features', v_set.custom_max_features;
    end if;
    for f in select * from billing_features where key = any(v_feats) loop
      if not f.is_active or not f.custom_allowed
         or (v_cur = 'BDT' and f.price_month_bdt is null) or (v_cur = 'USD' and f.price_month_usd is null) then
        raise exception '% cannot be added to a custom package', f.name;
      end if;
      v_sum := v_sum + case when v_cur = 'BDT' then f.price_month_bdt else f.price_month_usd end;
    end loop;
    if (select count(*) from billing_features where key = any(v_feats)) <> v_count then
      raise exception 'Unknown feature in the package';
    end if;
    v_pct := case when v_count >= 4 then v_set.discount_4 when v_count = 3 then v_set.discount_3
                  when v_count = 2 then v_set.discount_2 else 0 end;
    v_month := round(v_sum * (1 - v_pct / 100), v_dec);
    v_month := greatest(v_month, case when v_cur = 'BDT' then v_set.custom_min_bdt else v_set.custom_min_usd end);
    v_list := case when p_interval = 'year' then round(v_month * v_set.yearly_months, v_dec) else v_month end;
    v_bundle_off := (case when p_interval = 'year' then round(v_sum * v_set.yearly_months, v_dec) else v_sum end) - v_list;
    select 'Custom: ' || string_agg(name, ' + ' order by sort_order) into v_name
    from billing_features where key = any(v_feats);

    -- A bundle that has everything picked and costs no more.
    select jsonb_build_object('plan_id', p.id, 'name', p.name, 'price',
             case when v_cur = 'BDT' and p_interval = 'month' then p.price_month_bdt
                  when v_cur = 'BDT' then p.price_year_bdt
                  when p_interval = 'month' then p.price_month_usd else p.price_year_usd end)
      into v_suggest
    from billing_plans p
    where p.is_active and p.is_public and p.kind in ('single', 'bundle')
      and (select coalesce(array_agg(feature_key), '{}') from billing_plan_features where plan_id = p.id) @> v_feats
      and (case when v_cur = 'BDT' and p_interval = 'month' then p.price_month_bdt
                when v_cur = 'BDT' then p.price_year_bdt
                when p_interval = 'month' then p.price_month_usd else p.price_year_usd end) <= v_list
    order by (select count(*) from billing_plan_features where plan_id = p.id) desc,
             (case when v_cur = 'BDT' then p.price_month_bdt else p.price_month_usd end)
    limit 1;
  end if;

  -- Coupon
  if nullif(btrim(coalesce(p_coupon, '')), '') is not null then
    select * into v_coupon from coupons where upper(code) = upper(btrim(p_coupon));
    if not found or not v_coupon.is_active then
      v_coupon_msg := 'This coupon code is not valid';
    elsif v_coupon.starts_at is not null and v_coupon.starts_at > now() then
      v_coupon_msg := 'This coupon is not active yet';
    elsif v_coupon.ends_at is not null and v_coupon.ends_at < now() then
      v_coupon_msg := 'This coupon has expired';
    elsif v_coupon.intervals is not null and not (p_interval = any(v_coupon.intervals)) then
      v_coupon_msg := case when p_interval = 'month' then 'This coupon only works with yearly billing' else 'This coupon only works with monthly billing' end;
    elsif p_plan_id is null and not v_coupon.allow_custom then
      v_coupon_msg := 'This coupon does not work with custom packages';
    elsif p_plan_id is not null and v_coupon.plan_ids is not null and not (p_plan_id = any(v_coupon.plan_ids)) then
      v_coupon_msg := 'This coupon does not work with this plan';
    elsif v_coupon.max_uses is not null
          and (select count(*) from coupon_redemptions where coupon_id = v_coupon.id) >= v_coupon.max_uses then
      v_coupon_msg := 'This coupon has been used up';
    else
      select count(*) into v_used from coupon_redemptions where coupon_id = v_coupon.id and user_id = v_uid;
      if v_used >= v_coupon.max_uses_per_user then
        v_coupon_msg := 'You have already used this coupon';
      elsif v_coupon.percent_off is null and v_cur = 'BDT' and v_coupon.amount_off_bdt is null then
        v_coupon_msg := 'This coupon only works when paying in USD';
      elsif v_coupon.percent_off is null and v_cur = 'USD' and v_coupon.amount_off_usd is null then
        v_coupon_msg := 'This coupon only works when paying in BDT';
      else
        v_coupon_off := least(v_list, round(coalesce(
          v_list * v_coupon.percent_off / 100,
          case when v_cur = 'BDT' then v_coupon.amount_off_bdt else v_coupon.amount_off_usd end), v_dec));
      end if;
    end if;
    if v_coupon_msg is not null then
      v_coupon := null;
    end if;
  end if;

  -- What it replaces: upgrades start now and credit the unused days;
  -- the same or a cheaper plan starts when the current one ends.
  if v_uid is not null then
    v_cur_m := public.billing_current_paid(v_uid);
    if v_cur_m.id is not null then
      v_new_rate := v_list / case when p_interval = 'year' then 12 else 1 end;
      v_old_rate := coalesce(v_cur_m.list_price, v_cur_m.amount, 0) / case when v_cur_m.billing_interval = 'year' then 12 else 1 end;
      if v_feats @> v_cur_m.features and not (v_cur_m.features @> v_feats)
         and coalesce(v_cur_m.currency, v_cur) = v_cur and v_new_rate > v_old_rate then
        v_change := 'upgrade';
        v_credit := round(coalesce(v_cur_m.list_price, v_cur_m.amount, 0)
                    * greatest(0, extract(epoch from (v_cur_m.ends_at - now())))
                    / nullif(extract(epoch from (v_cur_m.ends_at - v_cur_m.starts_at)), 0), v_dec);
        v_credit := least(coalesce(v_credit, 0), v_list - v_coupon_off);
      elsif v_cur_m.features = v_feats then
        v_change := 'renew';
        v_starts := v_cur_m.ends_at;
      else
        v_change := 'change';
        v_starts := v_cur_m.ends_at;
      end if;
    end if;
  end if;
  v_ends := v_starts + case when p_interval = 'year' then interval '365 days' else interval '30 days' end;
  v_total := greatest(0, v_list - v_coupon_off - v_credit);

  return jsonb_build_object(
    'plan_id', p_plan_id,
    'name', v_name,
    'features', to_jsonb(v_feats),
    'interval', p_interval,
    'currency', v_cur,
    'full_price', v_list + v_bundle_off,
    'package_discount', v_bundle_off,
    'package_discount_pct', v_pct,
    'list_price', v_list,
    'coupon_id', v_coupon.id,
    'coupon_code', v_coupon.code,
    'coupon_off', v_coupon_off,
    'coupon_error', v_coupon_msg,
    'credit', v_credit,
    'total', v_total,
    'change', v_change,
    'replaces', case when v_cur_m.id is null then null
                     else jsonb_build_object('id', v_cur_m.id, 'name', v_cur_m.name, 'ends_at', v_cur_m.ends_at) end,
    'starts_at', v_starts,
    'ends_at', v_ends,
    'better_plan', v_suggest
  );
end;
$$;
revoke all on function public.quote_subscription(uuid, text[], text, text, text) from public;
grant execute on function public.quote_subscription(uuid, text[], text, text, text) to anon, authenticated;

-- Create the membership a quote describes (used on admin confirm and
-- for free-with-coupon purchases).
create or replace function public.billing_activate(
  p_user uuid, p_quote jsonb, p_source text, p_request uuid, p_amount numeric
)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_feats   text[] := array(select jsonb_array_elements_text(p_quote -> 'features'));
  v_plan    uuid := nullif(p_quote ->> 'plan_id', '')::uuid;
  v_change  text := p_quote ->> 'change';
  v_cur_m   memberships%rowtype := public.billing_current_paid(p_user);
  v_starts  timestamptz;
  v_id      uuid;
  v_len     interval := case when p_quote ->> 'interval' = 'year' then interval '365 days' else interval '30 days' end;
begin
  -- Recompute the start now: the admin may confirm days after the quote.
  if v_change = 'upgrade' or v_cur_m.id is null then
    v_starts := now();
    if v_change = 'upgrade' and v_cur_m.id is not null then
      update memberships set status = 'ended', ended_at = now(), ends_at = least(ends_at, now()),
             note = coalesce(note || ' ', '') || '(replaced by an upgrade)'
      where id = v_cur_m.id;
    end if;
  else
    v_starts := greatest(now(), v_cur_m.ends_at);
    -- the current one ends on time; no grace overlap with the next term
    update memberships set cancel_at_period_end = true where id = v_cur_m.id;
  end if;

  insert into memberships (user_id, source, plan_id, name, features, limits, billing_interval,
                           currency, amount, list_price, starts_at, ends_at, payment_request_id)
  values (p_user, p_source, v_plan, p_quote ->> 'name', v_feats,
          public.billing_limits_for(v_feats, v_plan), p_quote ->> 'interval',
          p_quote ->> 'currency', p_amount, coalesce((p_quote ->> 'list_price')::numeric, p_amount),
          v_starts, v_starts + v_len, p_request)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.billing_activate(uuid, jsonb, text, uuid, numeric) from public, anon, authenticated;

create or replace function public.submit_subscription_payment(
  p_plan_id        uuid,
  p_features       text[],
  p_interval       text,
  p_currency       text,
  p_coupon         text,
  p_payer          text,
  p_transaction_id text,
  p_proof_path     text default null
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_quote  jsonb;
  v_total  numeric;
  v_cur    text;
  v_method text;
  v_payer  text := btrim(coalesce(p_payer, ''));
  v_trx    text := btrim(coalesce(p_transaction_id, ''));
  v_proof  text := nullif(btrim(coalesce(p_proof_path, '')), '');
  v_id     uuid;
  v_mid    uuid;
begin
  if v_uid is null then raise exception 'Sign in to pay'; end if;
  if not public.is_approved_user() then
    raise exception 'Your account is waiting for approval. You can pay once it is approved.';
  end if;
  if public.billing_is_staff(v_uid) then
    raise exception 'Staff accounts already have every feature';
  end if;

  v_quote := public.quote_subscription(p_plan_id, p_features, p_interval, p_currency, p_coupon);
  if v_quote ->> 'coupon_error' is not null then
    raise exception '%', v_quote ->> 'coupon_error';
  end if;
  v_total := (v_quote ->> 'total')::numeric;
  v_cur := v_quote ->> 'currency';

  if exists (select 1 from payment_requests
             where user_id = v_uid and kind in ('plan', 'subscription') and status = 'pending') then
    raise exception 'You already have a plan payment waiting for review';
  end if;

  -- Free with a coupon: no payment to check.
  if v_total <= 0 then
    v_mid := public.billing_activate(v_uid, v_quote, 'coupon', null, 0);
    if v_quote ->> 'coupon_id' is not null then
      insert into coupon_redemptions (coupon_id, user_id, membership_id, amount_off, currency)
      values ((v_quote ->> 'coupon_id')::uuid, v_uid, v_mid, (v_quote ->> 'coupon_off')::numeric, v_cur);
    end if;
    insert into audit_log (actor_id, action, target_user_id, details)
    values (v_uid, 'plan_activated_by_coupon', v_uid, v_quote);
    return jsonb_build_object('status', 'active', 'membership_id', v_mid);
  end if;

  if v_cur = 'BDT' then
    v_payer := regexp_replace(v_payer, '[\s-]', '', 'g');
    if v_payer !~ '^\+?[0-9]{8,15}$' then
      raise exception 'Enter the mobile number you paid from, digits only';
    end if;
  elsif length(v_payer) < 3 or length(v_payer) > 120 then
    raise exception 'Enter the account or email you paid from';
  end if;
  if length(v_trx) < 6 or length(v_trx) > 40 or v_trx !~ '^[A-Za-z0-9-]+$' then
    raise exception 'Enter the transaction ID from your payment message, letters and digits only';
  end if;
  if v_proof is not null and split_part(v_proof, '/', 1) <> v_uid::text then
    raise exception 'The proof file must be one you uploaded';
  end if;
  if exists (select 1 from payment_requests
             where lower(transaction_id) = lower(v_trx) and status in ('pending', 'approved')) then
    raise exception 'This transaction ID has already been submitted';
  end if;

  select coalesce(nullif(btrim(setting_value), ''), case when v_cur = 'BDT' then 'Mobile payment' else 'International payment' end)
    into v_method
  from site_settings
  where setting_key = case when v_cur = 'BDT' then 'manual_payment_method' else 'manual_payment_usd_method' end;
  v_method := coalesce(v_method, case when v_cur = 'BDT' then 'Mobile payment' else 'International payment' end);

  insert into payment_requests (user_id, kind, plan_name, plan_id, custom_features, billing_interval,
                                coupon_id, quote, amount, currency, method, payer_number, transaction_id, proof_path)
  values (v_uid, 'subscription',
          (v_quote ->> 'name') || case when p_interval = 'year' then ', yearly' else ', monthly' end,
          p_plan_id, case when p_plan_id is null then array(select jsonb_array_elements_text(v_quote -> 'features')) end,
          p_interval, (v_quote ->> 'coupon_id')::uuid, v_quote, v_total, v_cur, v_method, v_payer, v_trx, v_proof)
  returning id into v_id;

  if v_quote ->> 'coupon_id' is not null then
    insert into coupon_redemptions (coupon_id, user_id, payment_request_id, amount_off, currency)
    values ((v_quote ->> 'coupon_id')::uuid, v_uid, v_id, (v_quote ->> 'coupon_off')::numeric, v_cur);
  end if;

  return jsonb_build_object('status', 'pending', 'request_id', v_id, 'amount', v_total, 'currency', v_cur);
end;
$$;
revoke all on function public.submit_subscription_payment(uuid, text[], text, text, text, text, text, text) from public, anon;
grant execute on function public.submit_subscription_payment(uuid, text[], text, text, text, text, text, text) to authenticated;

-- Admin confirm / reject: now handles 'subscription' too, and old
-- 'plan' requests turn into the matching new plan.
create or replace function public.review_payment_request(
  p_id      uuid,
  p_approve boolean,
  p_note    text default null
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_req     payment_requests%rowtype;
  v_plan    billing_plans%rowtype;
  v_quote   jsonb;
  v_mid     uuid;
  v_note    text := nullif(btrim(coalesce(p_note, '')), '');
  v_feats   text[];
begin
  if not public.is_admin() then
    raise exception 'Only admins can review payments';
  end if;

  select * into v_req from payment_requests where id = p_id for update;
  if not found then raise exception 'Payment request not found'; end if;
  if v_req.status <> 'pending' then raise exception 'This payment was already %', v_req.status; end if;
  if not p_approve and v_note is null then
    raise exception 'Say why the payment is rejected; the student sees this';
  end if;

  if p_approve then
    if v_req.kind = 'subscription' then
      v_mid := public.billing_activate(v_req.user_id, v_req.quote, 'payment', v_req.id, v_req.amount);
      update coupon_redemptions set membership_id = v_mid where payment_request_id = v_req.id;
      insert into payments (user_id, plan_name, amount, currency, payment_method, transaction_id, status, paid_at, membership_id)
      values (v_req.user_id, v_req.plan_name, v_req.amount, v_req.currency, v_req.method, v_req.transaction_id, 'completed', now(), v_mid);

    elsif v_req.kind = 'plan' then
      select * into v_plan from billing_plans where legacy_name = v_req.plan_name or name = v_req.plan_name
      order by coalesce(legacy_name = v_req.plan_name, false) desc limit 1;
      if not found then
        raise exception 'The % plan no longer exists. Reject this payment and ask the member to buy again.', v_req.plan_name;
      end if;
      select coalesce(array_agg(feature_key), '{}') into v_feats from billing_plan_features where plan_id = v_plan.id;
      v_quote := jsonb_build_object('plan_id', v_plan.id, 'name', v_plan.name, 'features', to_jsonb(v_feats),
                                    'interval', 'month', 'currency', v_req.currency, 'change', 'new');
      v_mid := public.billing_activate(v_req.user_id, v_quote, 'payment', v_req.id, v_req.amount);
      insert into payments (user_id, plan_name, amount, currency, payment_method, transaction_id, status, paid_at, membership_id)
      values (v_req.user_id, v_plan.name, v_req.amount, v_req.currency, v_req.method, v_req.transaction_id, 'completed', now(), v_mid);

    else
      update certificates set locked = false, unlocked_at = now()
      where user_id = v_req.user_id and course_id = v_req.course_id and locked;
      insert into certificate_purchases (user_id, course_id, certificate_id, amount, payment_method, status)
      values (v_req.user_id, v_req.course_id, v_req.certificate_id, v_req.amount, v_req.method, 'paid');
      insert into payments (user_id, plan_name, amount, currency, payment_method, transaction_id, status, paid_at)
      values (v_req.user_id, 'Certificate', v_req.amount, v_req.currency, v_req.method, v_req.transaction_id, 'completed', now());
    end if;
  else
    -- a rejected payment gives the coupon back
    delete from coupon_redemptions where payment_request_id = v_req.id;
  end if;

  update payment_requests
  set status      = case when p_approve then 'approved' else 'rejected' end,
      admin_note  = v_note,
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = p_id;

  insert into audit_log (actor_id, action, target_user_id, details)
  values (auth.uid(),
          case when p_approve then 'payment_approved' else 'payment_rejected' end,
          v_req.user_id,
          jsonb_build_object('request_id', v_req.id, 'kind', v_req.kind, 'plan', v_req.plan_name,
                             'course_id', v_req.course_id, 'amount', v_req.amount, 'currency', v_req.currency,
                             'transaction_id', v_req.transaction_id, 'note', v_note, 'membership_id', v_mid));

  return jsonb_build_object('ok', true, 'status', case when p_approve then 'approved' else 'rejected' end);
end;
$$;
revoke all on function public.review_payment_request(uuid, boolean, text) from public, anon;
grant execute on function public.review_payment_request(uuid, boolean, text) to authenticated;

-- Payment emails: name subscription purchases properly.
create or replace function public.email_on_payment_request()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_email text;
  v_name  text;
  v_item  text;
  v_data  jsonb;
begin
  select email, coalesce(nullif(btrim(full_name), ''), split_part(email, '@', 1))
    into v_email, v_name
  from profiles where id = new.user_id;

  if new.kind in ('plan', 'subscription') then
    v_item := new.plan_name || case when new.kind = 'plan' then ' plan' else '' end;
  else
    select 'Certificate for ' || title into v_item from courses where id = new.course_id;
    v_item := coalesce(v_item, 'Course certificate');
  end if;

  v_data := jsonb_build_object(
    'name', v_name, 'email', v_email, 'item', v_item, 'kind', new.kind,
    'amount', new.amount, 'currency', new.currency, 'method', new.method,
    'payer_number', new.payer_number, 'transaction_id', new.transaction_id, 'note', new.admin_note
  );

  if tg_op = 'INSERT' then
    perform public.queue_email(v_email, 'payment_received', v_data);
    perform public.queue_admin_email('admin_new_payment', v_data);
  elsif new.status is distinct from old.status then
    if new.status = 'approved' then
      perform public.queue_email(v_email, 'payment_approved', v_data);
    elsif new.status = 'rejected' then
      perform public.queue_email(v_email, 'payment_rejected', v_data);
    end if;
  end if;
  return new;
end;
$$;

-- USD payment settings (Site settings → Payments)
insert into site_settings (category, setting_key, setting_value, setting_type, label, description, sort_order)
values
  ('payments', 'manual_payment_usd_method', '', 'text',
   'USD payment method', 'For members paying in USD, for example Wise, Payoneer or bank transfer. Leave empty to hide USD checkout.', 10),
  ('payments', 'manual_payment_usd_details', '', 'textarea',
   'USD payment details', 'Account name, account number or email, and anything else members need to send USD. One item per line.', 11)
on conflict (setting_key) do nothing;


-- ---------------------------------------------------------------------
-- 6. MEMBER ACTIONS
-- ---------------------------------------------------------------------
create or replace function public.start_trial()
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_set  billing_settings%rowtype;
  v_plan billing_plans%rowtype;
  v_feats text[];
  v_id   uuid;
begin
  if v_uid is null then raise exception 'Sign in first'; end if;
  if not public.is_approved_user() then
    raise exception 'Your account is waiting for approval. You can start the trial once it is approved.';
  end if;
  select * into v_set from billing_settings where id;
  if not v_set.trial_enabled then raise exception 'Free trials are not available right now'; end if;
  if exists (select 1 from memberships where user_id = v_uid and source = 'trial') then
    raise exception 'You have already used your free trial';
  end if;
  if (public.billing_current_paid(v_uid)).id is not null then
    raise exception 'You already have a paid plan';
  end if;
  select * into v_plan from billing_plans where id = v_set.trial_plan_id;
  if not found then raise exception 'Free trials are not set up'; end if;
  select coalesce(array_agg(feature_key), '{}') into v_feats from billing_plan_features where plan_id = v_plan.id;

  insert into memberships (user_id, source, plan_id, name, features, limits, billing_interval, starts_at, ends_at, note)
  values (v_uid, 'trial', v_plan.id, v_plan.name || ' trial', v_feats, public.billing_limits_for(v_feats, v_plan.id),
          'none', now(), now() + make_interval(days => v_set.trial_days), 'Free trial')
  returning id into v_id;
  return jsonb_build_object('ok', true, 'membership_id', v_id);
end;
$$;
revoke all on function public.start_trial() from public, anon;
grant execute on function public.start_trial() to authenticated;

create or replace function public.set_membership_cancel(p_membership uuid, p_cancel boolean)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
begin
  update memberships set cancel_at_period_end = p_cancel
  where id = p_membership and user_id = auth.uid() and status = 'active'
    and source in ('payment', 'legacy', 'coupon');
  if not found then raise exception 'Plan not found'; end if;
  insert into audit_log (actor_id, action, target_user_id, details)
  values (auth.uid(), case when p_cancel then 'plan_cancelled' else 'plan_resumed' end, auth.uid(),
          jsonb_build_object('membership_id', p_membership));
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.set_membership_cancel(uuid, boolean) from public, anon;
grant execute on function public.set_membership_cancel(uuid, boolean) to authenticated;

create or replace function public.join_licence(p_code text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_lic school_licences%rowtype;
begin
  if v_uid is null then raise exception 'Sign in first'; end if;
  if not public.is_approved_user() then raise exception 'Your account is waiting for approval'; end if;
  select * into v_lic from school_licences where join_code = upper(btrim(coalesce(p_code, ''))) for update;
  if not found or v_lic.status <> 'active' or v_lic.ends_at <= now() then
    raise exception 'This school code is not valid';
  end if;
  if exists (select 1 from licence_seats where licence_id = v_lic.id and user_id = v_uid) then
    raise exception 'You already have a seat at %', v_lic.name;
  end if;
  if (select count(*) from licence_seats where licence_id = v_lic.id) >= v_lic.seats then
    raise exception 'All seats at % are taken. Ask your teacher to free one.', v_lic.name;
  end if;
  insert into licence_seats (licence_id, user_id) values (v_lic.id, v_uid);
  return jsonb_build_object('ok', true, 'name', v_lic.name);
end;
$$;
revoke all on function public.join_licence(text) from public, anon;
grant execute on function public.join_licence(text) to authenticated;

-- A member leaves; the licence owner or an admin removes someone.
create or replace function public.remove_licence_seat(p_licence uuid, p_user uuid)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
begin
  if not (p_user = auth.uid() or public.is_admin()
          or exists (select 1 from school_licences where id = p_licence and owner_id = auth.uid())) then
    raise exception 'You cannot change seats on this licence';
  end if;
  delete from licence_seats where licence_id = p_licence and user_id = p_user;
  if not found then raise exception 'Seat not found'; end if;
  insert into audit_log (actor_id, action, target_user_id, details)
  values (auth.uid(), 'licence_seat_removed', p_user, jsonb_build_object('licence_id', p_licence));
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.remove_licence_seat(uuid, uuid) from public, anon;
grant execute on function public.remove_licence_seat(uuid, uuid) to authenticated;


-- ---------------------------------------------------------------------
-- 7. ADMIN ACTIONS
-- ---------------------------------------------------------------------
-- Grant a plan (p_plan) or a list of features (p_features) for p_days
-- (null = no end).
create or replace function public.admin_grant_access(
  p_user uuid, p_plan uuid, p_features text[], p_days int, p_note text
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_plan  billing_plans%rowtype;
  v_feats text[];
  v_name  text;
  v_id    uuid;
  v_note  text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_super_admin() then raise exception 'Only the super admin can grant access'; end if;
  if v_note is null then raise exception 'Say why you are granting access (kept in the audit log)'; end if;
  if p_days is not null and (p_days < 1 or p_days > 3650) then raise exception 'Days must be between 1 and 3650'; end if;
  if not exists (select 1 from profiles where id = p_user) then raise exception 'Member not found'; end if;

  if p_plan is not null then
    select * into v_plan from billing_plans where id = p_plan;
    if not found then raise exception 'Plan not found'; end if;
    select coalesce(array_agg(feature_key), '{}') into v_feats from billing_plan_features where plan_id = p_plan;
    v_name := v_plan.name;
  else
    select coalesce(array_agg(key order by sort_order), '{}'), string_agg(name, ' + ' order by sort_order)
      into v_feats, v_name
    from billing_features where key = any(coalesce(p_features, '{}'));
    if coalesce(array_length(v_feats, 1), 0) = 0 then raise exception 'Pick a plan or at least one feature'; end if;
  end if;

  insert into memberships (user_id, source, plan_id, name, features, limits, billing_interval,
                           starts_at, ends_at, granted_by, note)
  values (p_user, 'grant', p_plan, v_name || ' (granted)', v_feats, public.billing_limits_for(v_feats, p_plan),
          'none', now(), case when p_days is null then null else now() + make_interval(days => p_days) end,
          auth.uid(), v_note)
  returning id into v_id;

  insert into audit_log (actor_id, action, target_user_id, details)
  values (auth.uid(), 'access_granted', p_user,
          jsonb_build_object('membership_id', v_id, 'name', v_name, 'features', v_feats, 'days', p_days, 'note', v_note));
  return jsonb_build_object('ok', true, 'membership_id', v_id);
end;
$$;
revoke all on function public.admin_grant_access(uuid, uuid, text[], int, text) from public, anon;
grant execute on function public.admin_grant_access(uuid, uuid, text[], int, text) to authenticated;

create or replace function public.admin_end_membership(p_membership uuid, p_note text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_m    memberships%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_super_admin() then raise exception 'Only the super admin can end access'; end if;
  if v_note is null then raise exception 'Say why you are ending this access (kept in the audit log)'; end if;
  update memberships set status = 'ended', ended_at = now(), ends_at = least(coalesce(ends_at, now()), now()),
         note = coalesce(note || ' ', '') || '(ended by admin: ' || v_note || ')'
  where id = p_membership and status = 'active'
  returning * into v_m;
  if not found then raise exception 'Active access not found'; end if;
  insert into audit_log (actor_id, action, target_user_id, details)
  values (auth.uid(), 'access_ended', v_m.user_id,
          jsonb_build_object('membership_id', v_m.id, 'name', v_m.name, 'source', v_m.source, 'note', v_note));
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.admin_end_membership(uuid, text) from public, anon;
grant execute on function public.admin_end_membership(uuid, text) to authenticated;


-- ---------------------------------------------------------------------
-- 8. RENEWAL REMINDERS
--    Run daily, e.g. with Supabase Cron:
--      select cron.schedule('renewal-reminders', '0 3 * * *', 'select public.queue_renewal_reminders()');
--    Emails use the 'plan_ending' template in the send-emails function.
-- ---------------------------------------------------------------------
create or replace function public.queue_renewal_reminders()
returns int
language plpgsql security definer
set search_path = public
as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select m.id, m.name, m.ends_at, m.source, p.email,
           coalesce(nullif(btrim(p.full_name), ''), split_part(p.email, '@', 1)) as person,
           case when m.ends_at <= now() + interval '1 day' then 1 else 7 end as days_left
    from memberships m join profiles p on p.id = m.user_id
    where m.status = 'active' and m.ends_at is not null
      and m.ends_at > now() and m.ends_at <= now() + interval '7 days'
      and not m.cancel_at_period_end
      and m.source in ('payment', 'legacy', 'coupon', 'trial')
      and (
        (m.ends_at <= now() + interval '1 day' and m.reminded_1_at is null)
        or (m.ends_at > now() + interval '1 day' and m.reminded_7_at is null)
      )
      -- nothing to remind about if the next term is already paid
      and not exists (select 1 from memberships n2 where n2.user_id = m.user_id and n2.status = 'active'
                       and n2.starts_at >= m.ends_at - interval '1 minute' and n2.id <> m.id)
  loop
    perform public.queue_email(r.email, 'plan_ending', jsonb_build_object(
      'name', r.person, 'item', r.name, 'ends_at', to_char(r.ends_at, 'DD Mon YYYY'),
      'days_left', r.days_left, 'trial', r.source = 'trial'));
    if r.days_left = 1 then
      update memberships set reminded_1_at = now(), reminded_7_at = coalesce(reminded_7_at, now()) where id = r.id;
    else
      update memberships set reminded_7_at = now() where id = r.id;
    end if;
    n := n + 1;
  end loop;

  -- tidy: mark memberships past their grace period as ended
  update memberships m set status = 'ended', ended_at = now()
  from billing_settings s
  where m.status = 'active' and m.ends_at is not null
    and m.ends_at + make_interval(days => s.grace_days) < now();
  return n;
end;
$$;
revoke all on function public.queue_renewal_reminders() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 9. EXISTING PAID MEMBERS
-- ---------------------------------------------------------------------
insert into memberships (user_id, source, plan_id, name, features, limits, billing_interval,
                         currency, list_price, starts_at, ends_at, note)
select s.user_id, 'legacy', p.id, p.name,
       (select coalesce(array_agg(feature_key), '{}') from billing_plan_features where plan_id = p.id),
       public.billing_limits_for((select coalesce(array_agg(feature_key), '{}') from billing_plan_features where plan_id = p.id), p.id),
       case when s.expires_at is not null and s.expires_at - s.started_at > interval '60 days' then 'year' else 'month' end,
       'BDT',
       coalesce((select pay.amount from payments pay where pay.subscription_id = s.id and pay.status = 'completed'
                 order by pay.paid_at desc nulls last limit 1),
                case when s.plan_name = 'Engineer' then 1200 else 500 end),
       s.started_at, s.expires_at,
       'Moved from the old ' || s.plan_name || ' plan'
from user_subscriptions s
join billing_plans p on p.slug = case when s.plan_name = 'Engineer' then 'all-access' else 'pro' end
where s.status = 'active'
  and s.plan_name <> 'Explorer'
  and (s.expires_at is null or s.expires_at > now())
  and not exists (select 1 from memberships m where m.user_id = s.user_id and m.source = 'legacy');

-- The old Robot Lab / Learning Engine free-or-paid switches are replaced
-- by plans (to make a feature free for everyone, add it to the Free plan).
delete from site_settings where setting_key in ('lab_access_mode', 'learn_access_mode');
