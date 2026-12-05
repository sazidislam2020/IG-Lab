-- =====================================================================
-- 0026 — Audit fixes + manual payments + email notifications
--
-- Run this whole file once in the Supabase SQL editor. It is safe to
-- re-run. It does NOT yet stop students inserting submissions directly:
-- that is 0027, which you run only after the submit-task edge function
-- is deployed (see PROJECT.md, "Manual payments and emails").
--
--  1. Points: drop the 0019 policy that let any staff member award
--     points to anyone (0020's roster-scoped policy stays).
--  2. Content: only admins write tasks, course modules and module tasks.
--     Teachers keep read access.
--  3. task_open_to(): the paid-module rule, enforced on the server.
--  4. Completion: a manual pass by a teacher now also triggers course
--     completion and certificates (before, only auto-graded inserts did).
--  5. Sign-up: the name typed at sign-up is saved to the profile.
--  6. The two free "demo" purchase functions are removed.
--  7. Manual payments: payment_requests table, submit and review
--     functions, storage buckets for proofs and the QR image, and the
--     payment settings an admin fills in.
--  8. Email outbox: rows queued for sign-up and payment events; the
--     send-emails edge function delivers them.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. POINTS LEDGER
-- ---------------------------------------------------------------------
drop policy if exists "Staff can award points" on points_ledger;


-- ---------------------------------------------------------------------
-- 2. CONTENT WRITES — admins only
-- ---------------------------------------------------------------------
drop policy if exists "Teachers can manage tasks" on tasks;
drop policy if exists "Admins can manage tasks" on tasks;
create policy "Admins can manage tasks"
  on tasks for all
  using (public.is_admin())
  with check (public.is_admin());

-- Reads: every signed-in user (the old FOR ALL policy also covered staff reads).
drop policy if exists "Signed-in users can view tasks" on tasks;
create policy "Signed-in users can view tasks"
  on tasks for select
  using (auth.uid() is not null);

drop policy if exists "Admins can manage modules" on course_modules;
create policy "Admins can manage modules"
  on course_modules for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can manage module_tasks" on module_tasks;
create policy "Admins can manage module_tasks"
  on module_tasks for all
  using (public.is_admin())
  with check (public.is_admin());


-- ---------------------------------------------------------------------
-- 3. PAID-MODULE RULE ON THE SERVER
--    True when the user may submit this task: staff; an active paid
--    plan; a free course; a free module containing the task; or a task
--    that sits in no module at all (nothing marks it paid).
-- ---------------------------------------------------------------------
create or replace function public.task_open_to(p_user uuid, p_task uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select
    exists (
      select 1 from profiles
      where id = p_user and role in ('teacher', 'admin', 'super_admin')
    )
    or exists (
      select 1 from user_subscriptions s
      where s.user_id = p_user
        and s.status = 'active'
        and s.plan_name <> 'Explorer'
        and (s.expires_at is null or s.expires_at > now())
    )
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


-- ---------------------------------------------------------------------
-- 4. COMPLETION ON MANUAL PASS
--    check_course_completion() only reads NEW, so it works for updates.
-- ---------------------------------------------------------------------
drop trigger if exists on_submission_passed_update on submissions;
create trigger on_submission_passed_update
  after update of passed on submissions
  for each row
  when (new.passed is true and old.passed is distinct from true)
  execute function check_course_completion();


-- ---------------------------------------------------------------------
-- 5. SIGN-UP NAME
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Fill in names that were typed at sign-up but never saved.
update profiles p
set full_name = btrim(u.raw_user_meta_data ->> 'full_name')
from auth.users u
where u.id = p.id
  and (p.full_name is null or btrim(p.full_name) = '')
  and nullif(btrim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), '') is not null;


-- ---------------------------------------------------------------------
-- 6. REMOVE FREE "DEMO" PURCHASES
-- ---------------------------------------------------------------------
drop function if exists public.unlock_certificate(uuid);
drop function if exists public.activate_demo_subscription(text, text);


-- ---------------------------------------------------------------------
-- 7. MANUAL PAYMENTS
-- ---------------------------------------------------------------------

-- 7a. Settings the admin fills in (Site settings → Payments)
insert into site_settings (category, setting_key, setting_value, setting_type, label, description, sort_order)
values
  ('payments', 'manual_payment_method', 'bKash', 'text',
   'Payment method', 'Shown to students, for example bKash, Nagad or Rocket.', 1),
  ('payments', 'manual_payment_number', '', 'text',
   'Receiving number', 'The number students send money to.', 2),
  ('payments', 'manual_payment_account_type', 'Personal', 'text',
   'Account type', 'For example Personal or Merchant. Tells students whether to use Send Money or Payment.', 3),
  ('payments', 'manual_payment_qr', '', 'image',
   'QR code', 'Upload the QR code from your payment app. Students scan it to pay.', 4),
  ('payments', 'manual_payment_instructions',
   E'Open your payment app and choose Send Money.\nScan the QR code or enter the number below.\nSend the exact amount shown.\nCopy the transaction ID from the confirmation message.',
   'textarea',
   'Instructions', 'One step per line. Shown above the QR code.', 5)
on conflict (setting_key) do nothing;

-- The home page footer had links to pages that don't exist; it now links
-- to real places, plus this address when it's filled in.
insert into site_settings (category, setting_key, setting_value, setting_type, label, description, sort_order)
values ('footer', 'footer_contact_email', '', 'text',
        'Contact email', 'Shown in the footer as a Contact link. Leave empty to hide it.', 83)
on conflict (setting_key) do nothing;

-- 7b. Requests
create table if not exists payment_requests (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references profiles(id) on delete cascade,
  kind            text not null check (kind in ('plan', 'certificate')),
  plan_name       text,
  course_id       uuid references courses(id) on delete set null,
  certificate_id  uuid references certificates(id) on delete set null,
  amount          numeric(10,2) not null check (amount > 0),
  currency        text not null default 'BDT',
  method          text not null,
  payer_number    text not null,
  transaction_id  text not null,
  proof_path      text,
  status          text not null default 'pending'
                  check (status in ('pending', 'approved', 'rejected')),
  admin_note      text,
  reviewed_by     uuid references profiles(id) on delete set null,
  reviewed_at     timestamptz,
  created_at      timestamptz not null default now(),
  constraint payment_requests_item check (
    (kind = 'plan' and plan_name is not null)
    or (kind = 'certificate' and course_id is not null)
  )
);

-- A transaction ID can back only one live request.
create unique index if not exists payment_requests_trx_unique
  on payment_requests (lower(transaction_id))
  where status in ('pending', 'approved');

create index if not exists payment_requests_user_idx on payment_requests(user_id, created_at desc);
create index if not exists payment_requests_status_idx on payment_requests(status, created_at);

alter table payment_requests enable row level security;

drop policy if exists "Users read own payment requests" on payment_requests;
create policy "Users read own payment requests"
  on payment_requests for select
  using (auth.uid() = user_id);

drop policy if exists "Admins read payment requests" on payment_requests;
create policy "Admins read payment requests"
  on payment_requests for select
  using (public.is_admin());
-- No insert/update policies: writes go through the functions below.

-- 7c. Submit
create or replace function public.submit_payment_request(
  p_kind           text,
  p_plan_name      text,
  p_course_id      uuid,
  p_payer_number   text,
  p_transaction_id text,
  p_proof_path     text default null
)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_plan    site_pricing_plans%rowtype;
  v_cert    certificates%rowtype;
  v_amount  numeric;
  v_method  text;
  v_payer   text := regexp_replace(coalesce(p_payer_number, ''), '[\s-]', '', 'g');
  v_trx     text := btrim(coalesce(p_transaction_id, ''));
  v_proof   text := nullif(btrim(coalesce(p_proof_path, '')), '');
  v_id      uuid;
begin
  if v_uid is null then
    raise exception 'Sign in to pay';
  end if;
  if not public.is_approved_user() then
    raise exception 'Your account is waiting for approval. You can pay once it is approved.';
  end if;
  if v_payer !~ '^\+?[0-9]{8,15}$' then
    raise exception 'Enter the mobile number you paid from, digits only';
  end if;
  if length(v_trx) < 6 or length(v_trx) > 40 or v_trx !~ '^[A-Za-z0-9]+$' then
    raise exception 'Enter the transaction ID from your payment message, letters and digits only';
  end if;
  if v_proof is not null and split_part(v_proof, '/', 1) <> v_uid::text then
    raise exception 'The proof file must be one you uploaded';
  end if;
  if exists (
    select 1 from payment_requests
    where lower(transaction_id) = lower(v_trx) and status in ('pending', 'approved')
  ) then
    raise exception 'This transaction ID has already been submitted';
  end if;

  select coalesce(nullif(btrim(setting_value), ''), 'Mobile payment') into v_method
  from site_settings where setting_key = 'manual_payment_method';
  v_method := coalesce(v_method, 'Mobile payment');

  if p_kind = 'plan' then
    select * into v_plan from site_pricing_plans
    where name = p_plan_name and is_active
    limit 1;
    if not found then
      raise exception 'That plan is not available';
    end if;
    if v_plan.name = 'Explorer' then
      raise exception 'Explorer is free, there is nothing to pay';
    end if;
    v_amount := coalesce(nullif(regexp_replace(v_plan.price, '[^0-9.]', '', 'g'), '')::numeric, 0);
    if v_amount <= 0 then
      raise exception 'This plan has no fixed price. Contact us to buy it.';
    end if;
    if exists (
      select 1 from payment_requests
      where user_id = v_uid and kind = 'plan' and status = 'pending'
    ) then
      raise exception 'You already have a plan payment waiting for review';
    end if;

    insert into payment_requests (user_id, kind, plan_name, amount, method, payer_number, transaction_id, proof_path)
    values (v_uid, 'plan', v_plan.name, v_amount, v_method, v_payer, v_trx, v_proof)
    returning id into v_id;

  elsif p_kind = 'certificate' then
    select * into v_cert from certificates
    where user_id = v_uid and course_id = p_course_id;
    if not found then
      raise exception 'Finish the course first to get its certificate';
    end if;
    if not v_cert.locked then
      raise exception 'Your certificate is already unlocked';
    end if;
    select coalesce(certificate_price, 0) into v_amount from courses where id = p_course_id;
    if coalesce(v_amount, 0) <= 0 then
      raise exception 'This certificate is free';
    end if;
    if exists (
      select 1 from payment_requests
      where user_id = v_uid and kind = 'certificate' and course_id = p_course_id and status = 'pending'
    ) then
      raise exception 'You already have a payment for this certificate waiting for review';
    end if;

    insert into payment_requests (user_id, kind, course_id, certificate_id, amount, method, payer_number, transaction_id, proof_path)
    values (v_uid, 'certificate', p_course_id, v_cert.id, v_amount, v_method, v_payer, v_trx, v_proof)
    returning id into v_id;

  else
    raise exception 'Unknown payment type';
  end if;

  return v_id;
end;
$$;

revoke all on function public.submit_payment_request(text, text, uuid, text, text, text) from public, anon;
grant execute on function public.submit_payment_request(text, text, uuid, text, text, text) to authenticated;

-- 7d. Review (admins)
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
  v_plan    site_pricing_plans%rowtype;
  v_expires timestamptz;
  v_sub_id  uuid;
  v_note    text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin() then
    raise exception 'Only admins can review payments';
  end if;

  select * into v_req from payment_requests where id = p_id for update;
  if not found then
    raise exception 'Payment request not found';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'This payment was already %', v_req.status;
  end if;
  if not p_approve and v_note is null then
    raise exception 'Say why the payment is rejected; the student sees this';
  end if;

  if p_approve then
    if v_req.kind = 'plan' then
      select * into v_plan from site_pricing_plans where name = v_req.plan_name limit 1;
      v_expires := case
        when position('year' in lower(coalesce(v_plan.period, ''))) > 0 then now() + interval '365 days'
        when position('month' in lower(coalesce(v_plan.period, ''))) > 0 then now() + interval '30 days'
        else null
      end;

      update user_subscriptions set status = 'cancelled'
      where user_id = v_req.user_id and status = 'active';

      insert into user_subscriptions (user_id, plan_name, status, expires_at)
      values (v_req.user_id, v_req.plan_name, 'active', v_expires)
      returning id into v_sub_id;

      insert into payments (user_id, subscription_id, plan_name, amount, currency,
                            payment_method, transaction_id, status, paid_at)
      values (v_req.user_id, v_sub_id, v_req.plan_name, v_req.amount, v_req.currency,
              v_req.method, v_req.transaction_id, 'completed', now());
    else
      update certificates set locked = false, unlocked_at = now()
      where user_id = v_req.user_id and course_id = v_req.course_id and locked;

      insert into certificate_purchases (user_id, course_id, certificate_id, amount, payment_method, status)
      values (v_req.user_id, v_req.course_id, v_req.certificate_id, v_req.amount, v_req.method, 'paid');
    end if;
  end if;

  update payment_requests
  set status      = case when p_approve then 'approved' else 'rejected' end,
      admin_note  = v_note,
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = p_id;

  insert into audit_log (actor_id, action, target_user_id, details)
  values (
    auth.uid(),
    case when p_approve then 'payment_approved' else 'payment_rejected' end,
    v_req.user_id,
    jsonb_build_object(
      'request_id', v_req.id, 'kind', v_req.kind, 'plan', v_req.plan_name,
      'course_id', v_req.course_id, 'amount', v_req.amount,
      'transaction_id', v_req.transaction_id, 'note', v_note
    )
  );

  return jsonb_build_object('ok', true, 'status', case when p_approve then 'approved' else 'rejected' end);
end;
$$;

revoke all on function public.review_payment_request(uuid, boolean, text) from public, anon;
grant execute on function public.review_payment_request(uuid, boolean, text) to authenticated;

-- 7e. Storage: private proofs, public site assets (the QR image)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('payment-proofs', 'payment-proofs', false, 5242880,
   array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
  ('site-assets', 'site-assets', true, 2097152,
   array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "Users upload own payment proofs" on storage.objects;
create policy "Users upload own payment proofs"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users and admins read payment proofs" on storage.objects;
create policy "Users and admins read payment proofs"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "Admins manage site assets" on storage.objects;
create policy "Admins manage site assets"
  on storage.objects for all to authenticated
  using (bucket_id = 'site-assets' and public.is_admin())
  with check (bucket_id = 'site-assets' and public.is_admin());


-- ---------------------------------------------------------------------
-- 8. EMAIL OUTBOX
--    Triggers queue a row; the send-emails edge function (called by a
--    Database Webhook on INSERT) renders and sends it.
-- ---------------------------------------------------------------------
create table if not exists email_outbox (
  id          uuid primary key default gen_random_uuid(),
  to_email    text not null,
  template    text not null,
  data        jsonb not null default '{}'::jsonb,
  status      text not null default 'queued'
              check (status in ('queued', 'sending', 'sent', 'failed')),
  error       text,
  attempts    int not null default 0,
  created_at  timestamptz not null default now(),
  sent_at     timestamptz
);
create index if not exists email_outbox_status_idx on email_outbox(status, created_at);

alter table email_outbox enable row level security;
drop policy if exists "Admins read email outbox" on email_outbox;
create policy "Admins read email outbox"
  on email_outbox for select
  using (public.is_admin());
-- No client writes: only the triggers (security definer) and the
-- edge function (service role) touch it.

create or replace function public.queue_email(p_to text, p_template text, p_data jsonb)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if p_to is null or position('@' in p_to) = 0 then
    return;
  end if;
  insert into email_outbox (to_email, template, data) values (p_to, p_template, coalesce(p_data, '{}'::jsonb));
end;
$$;
revoke all on function public.queue_email(text, text, jsonb) from public, anon, authenticated;

-- Admins who should hear about new sign-ups and payments.
create or replace function public.queue_admin_email(p_template text, p_data jsonb)
returns void
language plpgsql security definer
set search_path = public
as $$
declare r record;
begin
  for r in
    select email from profiles
    where role in ('admin', 'super_admin') and status = 'approved' and email is not null
  loop
    perform public.queue_email(r.email, p_template, p_data);
  end loop;
end;
$$;
revoke all on function public.queue_admin_email(text, jsonb) from public, anon, authenticated;

-- 8a. Sign-up: received / approved / rejected
create or replace function public.email_on_profile_change()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_data jsonb := jsonb_build_object(
    'name', coalesce(nullif(btrim(new.full_name), ''), split_part(new.email, '@', 1)),
    'email', new.email
  );
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      perform public.queue_email(new.email, 'signup_received', v_data);
      perform public.queue_admin_email('admin_new_signup', v_data);
    end if;
  elsif new.status is distinct from old.status then
    if new.status = 'approved' then
      perform public.queue_email(new.email, 'signup_approved', v_data);
    elsif new.status = 'rejected' then
      perform public.queue_email(new.email, 'signup_rejected', v_data);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists email_on_profile_insert on profiles;
create trigger email_on_profile_insert
  after insert on profiles
  for each row execute function public.email_on_profile_change();

drop trigger if exists email_on_profile_status on profiles;
create trigger email_on_profile_status
  after update of status on profiles
  for each row execute function public.email_on_profile_change();

-- 8b. Payments: received / approved / rejected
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

  if new.kind = 'plan' then
    v_item := new.plan_name || ' plan';
  else
    select 'Certificate for ' || title into v_item from courses where id = new.course_id;
    v_item := coalesce(v_item, 'Course certificate');
  end if;

  v_data := jsonb_build_object(
    'name', v_name,
    'email', v_email,
    'item', v_item,
    'kind', new.kind,
    'amount', new.amount,
    'currency', new.currency,
    'method', new.method,
    'payer_number', new.payer_number,
    'transaction_id', new.transaction_id,
    'note', new.admin_note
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

drop trigger if exists email_on_payment_insert on payment_requests;
create trigger email_on_payment_insert
  after insert on payment_requests
  for each row execute function public.email_on_payment_request();

drop trigger if exists email_on_payment_status on payment_requests;
create trigger email_on_payment_status
  after update of status on payment_requests
  for each row execute function public.email_on_payment_request();
