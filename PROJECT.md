# Ignite Lab — Project & Push Handoff

Handoff notes for whoever (human or agent) pushes and deploys the pending work.
**Agents: read [AGENTS.md](AGENTS.md) first** (rules, code map, how emails and access work, live state, open work).
**No secrets belong in this file.** Credentials live in the owner's password manager / Windows Credential Manager only.

## Where things are

| Item | Value |
|---|---|
| Local folder | `C:\Abir\Ignite Lab\ignite-lab-app-day3` |
| GitHub repo | https://github.com/sazidislam2020/IG-Lab (remote `origin`) |
| Branch | `main` (Vercel deploys `main` automatically) |
| Live site | https://ig-lab-phi.vercel.app/ |
| Backend | Supabase (URL + anon key in `.env.local`, git-ignored) |
| Stack | React 18 + Vite 5 + react-router 6, Supabase, Three.js/Rapier, Monaco |

## Pushed commits

**Pushed to GitHub on 2026-12-05 as `sazidislam2020`** (live bundle `index-CZaTginL.js` confirmed). These were the commits:

- `f50d158` Fix broken teacher/admin/student flows found in the Dec 2026 audit
- `4442c23` Add this `PROJECT.md`
- `aa72884` Add admin/teacher panel UI audit (`docs/ADMIN_UI_AUDIT.md`)
- `7132803` Shared admin layout (sidebar + mobile drawer) and new admin Overview at `/admin`
- `e97ac5a` Update this list
- `aef42f2` Rebuilt admin Users + Site settings pages; checkboxes/selects visible again app-wide; `npm run lint` now covers `.jsx`
- `ca853f2` Update this list
- `7b8de27` Rebuilt admin Courses page (tables, switches, dialogs, URL-based navigation)
- `4d6a381` Update this list
- `85cb887` Rebuilt admin Approvals, Audit log and Analytics pages
- `96e8b53` Update this list
- `8d39eba` Rebuilt certificate & poster designer (canvas selection and undo fixed)
- `1b97971` Update this list
- `bcf6631` Rebuilt teacher pages: Overview, new Students page, Submission review (teachers now use the shared sidebar layout)
- `aff1ba1` Update this list
- `9781109` Starter-code fix: `supabase/migrations/0024_fix_seed_newlines.sql` (**already applied to the live DB on 2026-12-05**; 7 tasks had literal `\n` in starter code, and the Calculator boss task in expected output too)
- `bfabf9b` Rebuilt student pages: Home, Courses, course page, Leaderboard, Profile (all in the shared sidebar shell; search moved to the top bar)
- `e4304f8` and `f0fbb44` Update this list
- `c0e1318` Rebuilt Live classes and Projects pages (shared shell; host email no longer shown to students)
- `bfa45a4` Update this list
- `8a4df3a` host names: `supabase/migrations/0025_host_name_without_email.sql` (**already run on the live DB on 2026-12-05**; 10 classes had the host's email as host_name)
- `332acea` Security migration `0026` (+ `0027`), edge functions `submit-task`, `send-emails`, Judge0-based `execute-code` (**0026/0027 not run yet, functions not deployed**: see "Manual payments and emails: setup" below)
- `93c8333` Manual payment pages (`/payment`, `/admin/payments`), QR upload in Site settings, search, service worker, footer, robot lab touch
- `3092a2c` Task submit falls back to the old path until `submit-task` is deployed
- `cc386f2` Update this list (setup steps)
- `771a942` Admin payments layout fixes, proof opens without popup blocking, taller instruction box
- the commit that updates this list again

Both pass `npx eslint src` and `npm run build`.

## GitHub sign-in

Pushes are done as the repo owner **`sazidislam2020`** (GitHub CLI login on this PC; git uses `gh auth git-credential`).
Other accounts on this PC (`abirulislam-ops`, `abir2022`) must **not** be used for this repo. Check before pushing:
`gh auth status --active` should show `sazidislam2020`; if not, run `gh auth switch -u sazidislam2020`.

Agents: do **not** paste tokens or passwords into commands. If the push returns 403, stop and ask the owner.

## Push checklist

```powershell
cd "C:\Abir\Ignite Lab\ignite-lab-app-day3"
git status --short | Select-String -NotMatch '^\?\?'   # should print nothing (only untracked scratch files)
git log origin/main..main --oneline                     # commits about to go out
npm run lint; npm run build                             # lint: 0 errors (warnings OK); build must pass
git push origin main
```

Untracked scratch files in the repo root (`marker*.txt`, `fp*.txt`) must **not** be committed. They are safe to delete.

## Verify the deploy (after push)

Vercel builds in ~1–2 minutes. The live page should then reference the new bundle:

```powershell
npm run build   # note the dist/assets/index-<hash>.js name
(Invoke-WebRequest https://ig-lab-phi.vercel.app/).Content | Select-String 'assets/index-[^"]*\.js' -AllMatches
```

The hashes should match. The pre-fix bundle was `index-vnZrzvvO.js`. If the live site still serves that one, the deploy didn't happen.

Manual smoke test (logged in):
- Teacher dashboard → "Recent submissions" lists rows
- Admin → Courses → Manage teachers shows assigned teachers
- Admin → Courses → module → Add task saves and appears
- Admin → Analytics revenue is non-zero once payments exist
- Paid student opens `/learn` with Learn set to "paid"
- Admin sign-in lands on `/admin` (Overview) with the sidebar; at phone width the menu button opens the drawer

## What's in `f50d158`

| Fix | File |
|---|---|
| Ambiguous `profiles` embed → "Recent submissions" empty | `src/pages/TeacherDashboard.jsx` |
| Ambiguous embed → assigned teachers not shown | `src/pages/AdminCourses.jsx` |
| Admin task creation failed (missing `level_id`), now attaches a course level and shows errors | `src/pages/AdminCourses.jsx` |
| Paid users blocked from `/learn` | `src/components/LearnGate.jsx` |
| Revenue read from non-existent `subscriptions` table → `payments` | `src/pages/AdminAnalytics.jsx` |
| Runner outage burned the student's single attempt | `src/pages/TaskPage.jsx` |
| Teacher "Courses" card / admin "Approve" nav bounced | `src/pages/Dashboard.jsx`, `src/components/BottomNav.jsx` |

Revenue includes old demo-payment rows. From 0026 on, a payment row is only written when an admin confirms a manual payment.

## Manual payments and emails: setup (owner, in this order)

**Progress (2026-12-05):** 0026 is run. Resend account created (Google sign-in, sazidislam2020). Database Webhooks
enabled. Function settings `SITE_URL` and `EMAIL_FROM` (`Ignite Lab <onboarding@resend.dev>`, Resend's test sender:
it only delivers to the Resend account's own address until you verify a domain and change it) are set. Still to do:
create the Resend API key and add `RESEND_API_KEY` + `EMAIL_WEBHOOK_SECRET` (owner types them), deploy the functions,
create the webhook, run 0027, fill in the payment settings. Since then: `RESEND_API_KEY` and `EMAIL_WEBHOOK_SECRET` are
set, and the code is pushed. Later on 2026-12-05: `submit-task`, `execute-code` and `send-emails` deployed; webhook
`send_emails` (email_outbox Insert -> send-emails, timeout 10s, `x-webhook-secret` header) created; a test submission
was graded through `submit-task`; **0027 run** (no INSERT policy left on `submissions`). Still to do: step 6 (payment
number, QR, instructions) and the step 7 smoke test of emails.

There is no payment gateway. Students send money by bKash/Nagad/etc., then enter the number they paid from, the
transaction ID and an optional screenshot or PDF on `/payment`. An admin checks it in **Admin → Payments** and confirms
or rejects it. Emails go out when a student signs up, is approved or rejected, sends a payment, and when it's
confirmed or rejected. Admins get an email for each new sign-up and payment.

The site works if it's pushed before these steps: payments show "aren't set up yet", and task submissions use the
old path until `submit-task` is deployed.

1. **Run `supabase/migrations/0026_security_and_manual_payments.sql`** in the Supabase SQL editor (safe to re-run). It:
   drops "Staff can award points"; makes tasks/modules/module tasks admin-write-only; adds the paid-module check
   `task_open_to()`; triggers completion on a teacher's manual pass; saves the sign-up name (and backfills it);
   removes `unlock_certificate` and `activate_demo_subscription`; adds `payment_requests` with
   `submit_payment_request()` / `review_payment_request()`; creates the storage buckets `payment-proofs` (private)
   and `site-assets` (public, for the QR); adds the Payments settings and a footer contact email; adds
   `email_outbox` and its triggers.
2. **Email provider (Resend, free tier is enough to start).** Create an account at resend.com, verify a domain you
   own (until then it can only send to your own address), and create an API key. Keep the key out of git and out of this file.
3. **Deploy the edge functions** (Supabase CLI; sign in yourself, don't paste tokens into shared places):
   ```powershell
   cd "C:\Abir\Ignite Lab\ignite-lab-app-day3"
   npx supabase login
   npx supabase link --project-ref <your project ref>
   npx supabase functions deploy submit-task
   npx supabase functions deploy execute-code
   npx supabase functions deploy send-emails --no-verify-jwt
   npx supabase secrets set RESEND_API_KEY=<key> EMAIL_FROM="Ignite Lab <noreply@your-domain>" SITE_URL=https://ig-lab-phi.vercel.app EMAIL_WEBHOOK_SECRET=<long random string>
   ```
   Optional: `JUDGE0_URL` (+ `JUDGE0_KEY`, `JUDGE0_HOST` for RapidAPI) to use your own Judge0 instead of the free
   public `ce.judge0.com`, which is rate-limited. If the CLI changes `supabase/.temp/cli-latest`, don't commit it
   (`git checkout -- supabase/.temp/cli-latest`).
4. **Database webhook** (Dashboard → Database → Webhooks → Create): table `email_outbox`, event **Insert**, type
   **Supabase Edge Functions** → `send-emails`, method POST, add header `x-webhook-secret: <the same secret>`.
   Each call sends every queued email (failed ones are retried up to 3 times on the next call).
5. **Test a submission** as a student on a free task (Run, then Submit). When it's graded, **run
   `supabase/migrations/0027_submissions_server_only.sql`**. That closes direct inserts, so students can no longer
   forge output. Don't run 0027 before `submit-task` works.
6. **Admin → Site settings → Payments**: method, receiving number, account type, instructions (one step per line),
   and upload the QR code. **Footer**: contact email (optional).
7. **Smoke test**: sign up a test account → "we got your sign-up" email + admin email; approve it → approval email;
   as that student pay for a plan → "waiting for confirmation" email; Admin → Payments → Confirm → confirmation email,
   plan active on `/payment`. Check **Table editor → email_outbox** for `failed` rows and their `error`.

Tested on 2026-12-05 after 0026 was run (as super admin): Admin → Payments with sample rows on desktop and phone
(tabs, search, confirm/reject dialogs, proof link), the database functions' input checks, and the QR upload in
Site settings (test file deleted afterwards). Not yet tested end to end: a real payment from a student, and emails
(need the functions deployed and the webhook).

## Subscriptions (pushed 2026-12-05)

**Pushed to GitHub on 2026-12-05 as `sazidislam2020`, Vercel deploy confirmed.** Commits: `e937411` and `b0179dc` (plan in [docs/SUBSCRIPTIONS_PLAN.md](docs/SUBSCRIPTIONS_PLAN.md), migration 0028),
`9f23461` (all the screens), `88a0070` (plan-ending email, these notes), `2fd2ec2`, `433be2c` (0029), `828621e` and `621a1a8` (fixes from browser testing). The Learning Engine
repo has `0c67d8d` (labs lock without Data Lab); its build is already in `public/learning-engine`.

What it adds: `/pricing` (public), `/pricing/build` (custom package with a live price), `/checkout` (manual bKash, BDT or
USD), `/my-plan` (renew, cancel, trial, school code, limits, payments), `/school` (licence owners), and
**Admin → Subscriptions** for super admins (revenue, subscribers with grant and end, plans, features and custom package
settings, coupons, school licences). Access comes from one place, `my_entitlements()` / `has_feature()` in the database,
and the server enforces it too: course modules, code runs a day, projects, live classes a month and certificates.

### Setup (owner, in this order)

1. **Done 2026-12-05: ran 0028 and 0029.** Run `supabase/migrations/0028_subscriptions.sql` in the Supabase SQL editor, after 0026. It creates the plan
   tables, seeds the agreed prices, moves current `user_subscriptions` into `memberships` (nobody loses access) and
   replaces the old lab and learn "access mode" settings. It was tested on a local Postgres copy, not on live data.
2. **Admin → Site settings → Payments:** fill in the USD method and details (for example Wise, Payoneer or a bank account) if you
   take dollars. Without them, USD checkout tells members to pay in taka instead. Prices are edited in Admin → Subscriptions, not here.
3. **Done 2026-12-05.** **Redeploy `send-emails`** (`supabase functions deploy send-emails`) so it knows the new `plan_ending` email, and the
   payment emails link to My plan.
4. **Done 2026-12-05.** **Daily reminders and expiry:** in the SQL editor, enable `pg_cron` once (Database → Extensions) and run
   `select cron.schedule('renewal-reminders', '0 3 * * *', 'select public.queue_renewal_reminders()');`
   It emails members 7 days and 1 day before a plan ends and closes plans past their 3-day grace period. Access already
   stops on time without it; the job only sends emails and tidies up.
5. Check as a student: `/pricing` → pick a plan → checkout → submit; as super admin: Admin → Payments → Confirm; then
   the student's `/my-plan` shows the plan, and locked pages open.

## Growth features from the ICP audit (2026-12-05, not pushed)

From [docs/ICP_AUDIT.md](docs/ICP_AUDIT.md): no manual approval, sign-up asks who you are (student, parent, teacher,
school), class, phone and school; Bangla across the public pages, sign-up, pricing and the app shell (EN/বাংলা button,
`src/i18n/`); new landing page with a 3D robot arm; `/try` (try every feature without signing up) and a free robot-lab
taste for Free members; `/schools` with a demo/pilot form, **Admin → Schools** (start a 30-day pilot in one click);
parent accounts (`/parent`, link a child with the code on the child's Profile page) and weekly parent emails; teacher
CSV exports; referral partners (`?ref=CODE`, **Admin → Partners**); analytics (**Admin → Growth**), with Meta Pixel and
Google Analytics loading only after cookie consent; link previews (`og-image.png`); `/privacy`.

### Setup (owner, in this order)

1. Run `supabase/migrations/0030_icp_growth.sql` in the Supabase SQL editor. It approves everyone still waiting and
   from then on accounts start approved. Tested on a local Postgres (PGlite) with all migrations 0001–0030, not on live data.
2. Supabase → Authentication → Sign In / Providers → Email: keep **Confirm email** on. That is now the only check.
3. Redeploy the email function: `supabase functions deploy send-emails` (new `welcome`, `admin_school_request` and
   `parent_report` emails).
4. Weekly parent emails (Fridays 10:00 Dhaka): in the SQL editor run
   `select cron.schedule('parent-reports', '0 4 * * 5', 'select public.queue_parent_reports()');`
5. Admin → Site settings: check the WhatsApp number (`contact_whatsapp`), add the contact email, and if you run ads,
   the Meta Pixel ID and GA4 ID.

Done on 2026-12-05: steps 1–4, code pushed (a6b1532) and live on Vercel.

Email now goes through Brevo. Super admins edit every email (subject, text, footer, on/off) in
**Admin → Emails** (`/admin/emails`, migration 0031); the defaults live in
`supabase/functions/_shared/emailTemplates.js`. Supabase Auth's emails (confirm sign-up, reset password,
sign-in link, invite, email change, security code/notices) go through the `auth-email` function as the
**Send Email hook** (Authentication → Auth Hooks, HTTPS, secret in `SEND_EMAIL_HOOK_SECRET`; deploy with
`--no-verify-jwt`), so they're edited in Admin → Emails too. Turning the hook off falls back to Supabase's
own templates over SMTP.

### Email without a domain (Gmail)

Resend only delivers to the account owner until a domain is verified, so `send-emails` can send through Gmail instead
(about 500 emails a day). Gmail is used when `SMTP_USER` and `SMTP_PASS` are set; set `EMAIL_PROVIDER=resend` (or
remove them) to go back to Resend once you have a domain.

1. Make a Gmail for the app, turn on 2-Step Verification, then create an App password (Google Account → Security →
   App passwords). Owner types it; never commit it.
2. `npx supabase secrets set SMTP_USER=<gmail address> SMTP_PASS=<app password> --project-ref eldhuxylyduicwjwofmy`
3. Sign-up confirmation emails come from Supabase Auth, not this function: Authentication → Emails → SMTP Settings →
   host `smtp.gmail.com`, port `465`, username = the Gmail address, password = the same App password, sender email =
   the Gmail address, sender name `Ignite Lab`.

## 2026-12-06: emails editor, sign-in emails, ICP audit round 2 (pushed)

- `34946d2` Admin → Emails (migration 0031, run). `fae03df` sign-in emails through the `auth-email` Send Email
  hook (deployed, hook on). `c73e520`/`2727d09` [docs/ICP_AUDIT_2.md](docs/ICP_AUDIT_2.md), dashboard trial
  button, welcome email after confirmation (migration 0032, run), parents' yearly price line.
- Open work is listed in [AGENTS.md](AGENTS.md) section 9.

## Still open

Full list with file:line in [docs/AUDIT_2026-12-05.md](docs/AUDIT_2026-12-05.md). Everything in its "Still open" list
is now fixed in the commits above, once 0026/0027 are run and the functions deployed. Expected task outputs stay
visible to students on purpose: they're the target the student codes toward, and grading now runs on the server.
