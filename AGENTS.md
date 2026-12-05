# AGENTS.md: working on Ignite Lab

Instructions for any AI agent (or new developer) picking up this project. Read this first, then `PROJECT.md` (the
running handoff log) and `docs/ICP.md` (who we build for). Last updated 6 December 2026.

## 1. What this is

Ignite Lab is a web app where students in Bangladesh practise robotics, coding and data by doing it:
- a 3D robot arm lab;
- a code lab (Python, Java, C, C++, JavaScript);
- data labs (SQL, Sheets, Python, Power BI);
- courses with graded tasks;
- live classes and certificates.

It's paid monthly or yearly in taka by **manual bKash/Nagad** (an admin confirms each payment). There's no payment
gateway.

Who it's for (details in `docs/ICP.md`):
- **A:** parents of class 6–10 students;
- **B:** private schools buying seat licences;
- **C:** university students and job seekers wanting data skills;
- **D:** teachers, clubs and coaching centres.

The latest audit against these groups is `docs/ICP_AUDIT_2.md`; its open items are the work queue (section 9).

| Item | Value |
|---|---|
| Live site | https://ig-lab-phi.vercel.app (Vercel deploys `main` automatically, ~1–2 min) |
| Repo | https://github.com/sazidislam2020/IG-Lab, branch `main` |
| Local folder | `C:\Abir\Ignite Lab\ignite-lab-app-day3` (Windows; PowerShell and Git Bash both available) |
| Supabase project | ref `eldhuxylyduicwjwofmy` (database, auth, storage, edge functions, pg_cron) |
| Email | Brevo SMTP (300 emails/day on the free plan) |
| Learning Engine | separate repo at `C:\Abir\Ignite Lab\learning-engine`, built into `public/learning-engine/` |

## 2. Rules (non-negotiable)

1. **Secrets:**
   - Never type, paste, print or commit passwords, API keys, SMTP keys, hook secrets or tokens.
   - The owner types them (dashboard or `npx supabase secrets set ...`). Give them the command with a placeholder.
   - `.env.local`, `*.local` and `*.b64` are git-ignored. Keep it that way.
2. **Push only when the owner says so in chat.** Commit locally, then ask.
   - Push as the GitHub account **`sazidislam2020`** (`gh auth status --active`; switch with
     `gh auth switch -u sazidislam2020`).
   - Never use the other accounts on this PC. If a push returns 403, stop and ask.
3. **Commit only the files you changed, by name** (`git add path/one path/two`). Never `git add -A`. End every
   commit message with:
   `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (or your own model's line).
4. **Never commit:**
   - `docs/SETUP_EMAIL_AND_SIGNIN.md` and `docs/setup-img/` (the owner's internal setup guide);
   - scratch files in the root (`fp*.txt`, `marker*.txt`, `*.log`, `test_read.*`, `test-credentials.local`,
     `login.b64`);
   - `supabase/.temp/*` (`git checkout -- supabase/.temp/cli-latest` if the CLI touched it).
5. **The live database is production:**
   - Ask before running a migration or any write on it.
   - Read-only queries are fine.
   - Never delete users or data without a clear yes from the owner.
6. **Deploying an edge function with `--no-verify-jwt` needs the owner's OK** (or the owner runs it). Our automated
   permission check blocks it.
7. **Don't publish** anything about the owner (name, email, phone) to outside services.
8. **Keep the owner's style:**
   - plain, short English in UI text and docs;
   - every user-facing string in both **English and Bangla** (see section 5).

## 3. Commands

```powershell
npm install
npm run dev          # http://localhost:5173 (needs .env.local with VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)
npm run lint         # 0 errors required (warnings OK)
npm run build        # must pass before any commit
npm run build:engine # rebuild ../learning-engine into public/learning-engine (commit the output)
```

Supabase CLI (the owner is logged in on this PC; link once with
`npx supabase link --project-ref eldhuxylyduicwjwofmy`):

```powershell
npx supabase db query --linked "select ..."                                  # read-only checks
npx supabase db query --linked -f supabase/migrations/00NN_name.sql          # run a migration (ask first)
npx supabase functions deploy send-emails --project-ref eldhuxylyduicwjwofmy # verify_jwt=false comes from config.toml
npx supabase functions deploy auth-email --no-verify-jwt --project-ref eldhuxylyduicwjwofmy   # owner's OK needed
npx supabase secrets list --project-ref eldhuxylyduicwjwofmy                 # names only
```

Check a deploy: the live page should load the same `assets/index-<hash>.js` as your local `npm run build`.

## 4. Code map

```
src/
  App.jsx                 all routes; ProtectedRoute requiredRole="admin" | "super_admin" | "teacher"
  pages/                  student, teacher and public pages (Landing, Try, Schools, SignUp, Dashboard, TaskPage...)
  pages/admin/            Admin → Overview, Payments, Schools, Partners, Growth, Emails, Designs, subscriptions/
  pages/billing/          Pricing, PackageBuilder, Checkout, MyPlan, SchoolSeats
  pages/robotlab/         Robot Lab UI;  src/robot/ = arm kinematics, lessons (lessons.js), programs, 3D view
  components/admin/       AdminLayout (sidebar NAV; superOnly entries), ui.jsx (Panel, Button, Dialog, Switch...)
  components/landing/     landing hero (3D arm), pricing preview;  components/try/ = /try tasters
  components/FeatureGate  locks a page/feature by plan, offers the trial
  contexts/               AuthContext (user, profile, roles), EntitlementsContext (plan features), ThemeContext
  i18n/                   LanguageContext (t, n, lang), strings/*.js with `en` and `bn` blocks
  lib/                    supabase client, analytics (track), billing, studentData, certificate, csv
supabase/
  migrations/             0001…0032, run in number order (two files share 0004; both are applied)
  functions/              send-emails, auth-email, submit-task, execute-code (Judge0), _shared/
  config.toml             verify_jwt=false for send-emails
public/learning-engine/   built Learning Engine (Library reader + SQL/Sheets/Python/Power BI labs) shown at /learn
docs/                     ICP, audits, subscriptions plan (see section 8)
```

### Roles and access
- **Roles:** `profiles.role` is `student | teacher | admin | super_admin`. In SQL use `is_admin()` and
  `is_super_admin()`.
- **Account type:** `profiles.account_type` is `student | parent | teacher | school` (what they said at sign-up). It's
  separate from the role.
- **Status:** accounts start `approved`. Email confirmation (Supabase Auth) is the only gate.
- **Plans:**
  - Access comes from `my_entitlements()` / `has_feature()` in the database, read in the app through
    `EntitlementsContext` and `FeatureGate`.
  - The server enforces limits too: modules, code runs a day, projects, live classes, certificates.
  - Prices and plans are edited in Admin → Subscriptions, not in code.
- **Grading:** task grading runs on the server (`submit-task`). Students can't insert submissions directly
  (migration 0027).

### i18n
- Never hard-code UI text.
- Add a key to the right `src/i18n/strings/*.js` file in **both** the `en` and `bn` blocks.
- Use `t("file.key", {vars})` in components; `n()` gives Bangla digits.
- Admin pages are English only.

### Analytics
- `track(name, props)` (`src/lib/analytics.js`) calls the `track_event` RPC. It only accepts names on its allow-list
  (`supabase/migrations/0030_icp_growth.sql`, the `p_name not in (...)` line).
- **A new event name needs a migration** that redefines `track_event`, or it's silently dropped.
- Server-side events (for example `email_confirmed`, from 0032) insert into `analytics_events` directly.
- Meta Pixel and GA load only after cookie consent and only if their IDs are set in Site settings.

## 5. Emails (how they flow)

```
App emails: app or a DB trigger → email_outbox row → DB webhook "send_emails" (on insert, x-webhook-secret)
            → edge function send-emails → Brevo SMTP (port 465)
Sign-in emails (confirm, reset, magic link, invite, email change, code, security notices):
            Supabase Auth → Send Email hook → edge function auth-email → Brevo SMTP
            (hook off = Supabase sends its own templates via Auth SMTP settings, port 587)
```

- **All default texts** live in `supabase/functions/_shared/emailTemplates.js` (plain JS, imported by both Deno and
  the Vite app). Sending is in `_shared/mailer.ts`.
- **Super admins edit subject, body, footer and on/off** in **Admin → Emails** (`/admin/emails`). Edits are rows in
  `email_templates` (migration 0031); a missing row means the default text. Sign-in emails can't be switched off.
- **To add an email type:**
  1. Add a template to `TEMPLATES` (key, group, name, when, vars, sample, subject, body).
  2. Add any computed fill-ins in `buildVars`.
  3. Queue it with `queue_email(to, key, data)` in SQL.
  4. Redeploy `send-emails`.
- **Fill-ins** are `{{key}}`. Text values are escaped; `block: true` values are raw HTML (body only).
- **Welcome email:** goes out on email confirmation (0032), not at sign-up.
- **Scheduled jobs (pg_cron):**
  - `renewal-reminders`: daily 03:00 UTC;
  - `parent-reports`: Fridays 04:00 UTC.
- **The owner's internal setup guide** (Brevo, SMTP, hook, switching back, buying a domain) is
  `docs/SETUP_EMAIL_AND_SIGNIN.md`. Read it, but don't commit it.

## 6. How to test

- **Build and lint** before every commit.
- **SQL:** test migrations on PGlite (`@electric-sql/pglite`) before running them live.
  - Apply all migrations in order on top of a small Supabase-like prelude: an `auth` schema with `auth.users`
    (including `email_confirmed_at`), `auth.uid()` read from `request.jwt.claim.sub`, the `anon` / `authenticated` /
    `service_role` roles, and `storage` stubs.
  - **Test RLS with `set role authenticated`**: the superuser bypasses RLS, so tests as superuser prove nothing.
  - Make migrations safe to run twice (`create or replace`, `if not exists`, `drop ... if exists`).
- **UI:**
  - Headless Chrome (DevTools protocol) against a Vite server that aliases `lib/supabase`, `AuthContext`,
    `EntitlementsContext` and similar to in-memory mocks.
  - Check at 1440 px and 390 px: no sideways scroll, no console errors (React Router "future flag" warnings are fine).
- **Live checks:**
  - Read-only DB queries, and the live site signed out.
  - Pages behind sign-in need the owner's account; ask instead of guessing.
  - Don't sign up test accounts without asking. If you do, delete them afterwards with the owner's OK.
- **Report honestly:** say what you ran, what passed, and what you couldn't check.

## 7. Live state (6 Dec 2026)

- **Migrations:** 0001–0032 are run on the live database.
- **Edge functions:** `send-emails`, `auth-email`, `submit-task` and `execute-code` are deployed. The Send Email hook
  is on.
- **Email:** Brevo is the sender for both app and sign-in emails. Sender is a verified Gmail; no own domain yet.
- **Data:**
  - 10 approved student accounts, 0 payments, 0 school requests, 0 partners, 0 coupons.
  - Content: 2 courses ("Python Fundamentals", 7 tasks; "Web Development Basics", 2 tasks) and 10 Robot Lab lessons
    (engineering level).
- **Site settings:** WhatsApp is set. Contact email, Meta Pixel ID and GA ID are empty.
- **README.md is out of date** (it mentions 23 migrations and demo payments). Trust `PROJECT.md` and this file.

## 8. Docs index

| File | What |
|---|---|
| `PROJECT.md` | Handoff log: what was pushed when, setup steps done, push checklist |
| `docs/ICP.md` | Ideal customer profile, prices vs competitors, go-to-market moves |
| `docs/ICP_AUDIT.md`, `docs/ICP_AUDIT_2.md` | Audits of the site against the ICP (round 2 is current) |
| `docs/SUBSCRIPTIONS_PLAN.md` | How plans, bundles, trials and school licences work |
| `docs/AUDIT_2026-12-05.md`, `FUNCTIONAL_AUDIT.md`, `SECURITY_AUDIT.md`, `ADMIN_UI_AUDIT.md`, `UI_UX_AUDIT.md`, `LAB_REVIEW_2026-12-05.md` | Earlier audits (mostly fixed) |
| `CODE_EXECUTION.md`, `DEPLOY_PISTON.md` | Code runner notes |
| `docs/SETUP_EMAIL_AND_SIGNIN.md` | Internal: email and sign-in setup. **Never commit** |

## 9. Open work (priority order, from `docs/ICP_AUDIT_2.md`)

1. **Content (biggest gap, N1).**
   - Build a class 6–10 robotics and AI path, a job-ready data path (SQL → Sheets → Python → Power BI) and an
     olympiad practice path.
   - Add them as courses, modules and tasks in Admin → Courses or by migration.
   - Until then, soften the `/schools` claim about class 6–10 lessons.
2. **Beginner Robot Lab track (N2).** Simple lessons (move a joint, pick up a block, first program, loops) before the
   current engineering-level ones in `src/robot/lessons.js`.
3. **Faster first load (N6).**
   - The main bundle is about 1.5 MB (450 KB gzipped) and every page loads it.
   - Lazy-load the admin, teacher, project editor, labs and certificate routes with `React.lazy`.
   - Keep the landing, `/try` and sign-up pages light.
   - Then test on a mid-range Android phone and an old PC before keeping the "works on old lab PCs" claim.
4. **Google sign-in (N5).** Many students have no email of their own. Later: teacher-created student accounts.
5. **Funnel events (N7).**
   - Add first task passed, trial ended, payment confirmed and plan renewed (server-side where possible).
   - Show trial-to-paid by account type in Admin → Growth.
   - The owner sets the Pixel ID before running ads.
6. **Pricing tools (N8).**
   - Student and seasonal coupons (Admin → Subscriptions → Coupons).
   - A published club-pack price.
   - Maybe a cheaper "Lab only" school seat (৳99–৳149) for Bangla-medium schools.
7. **Starter data book (N10).** Check that the Library isn't empty for new users. If it is, ship a "Job-ready data"
   book with graded questions and open it by default.
8. **Owner tasks, not code (N9, L-b):**
   - set the contact email;
   - set up the first partners;
   - talk to 15 buyers;
   - run 3 school pilots.

Done since round 2: trial button on the dashboard (N3), welcome email after confirmation (N4), parent yearly price
line.

## 10. Before you finish a task

- `npm run lint` and `npm run build` pass. The SQL was tested on PGlite if you changed migrations.
- UI change: checked in a browser at desktop and phone width, in English and Bangla.
- New user-facing text exists in both `en` and `bn`.
- Committed only your own files, with the trailer. Not pushed unless the owner said so.
- `PROJECT.md` updated if you changed setup steps, ran something on live, or deployed a function.
- Told the owner plainly: what changed, what's live, what's not done, and anything they must do themselves
  (secrets, dashboard switches).
