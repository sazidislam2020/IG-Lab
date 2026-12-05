# Ignite Lab — Project & Push Handoff

Handoff notes for whoever (human or agent) pushes and deploys the pending work.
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

## Pending push

Commits on local `main` that are **not yet on GitHub** (check with `git log origin/main..main --oneline`):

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

## Why the push hasn't happened (auth)

Git on this PC is signed in as GitHub user **`abirulislam-ops`**, which has **no write access** to `sazidislam2020/IG-Lab`. `git push` returns 403.
Fix one of two ways before pushing:

1. **Preferred:** the repo owner (`sazidislam2020`) adds `abirulislam-ops` as a collaborator (repo → Settings → Collaborators) and the invite is accepted. After that, a plain `git push origin main` works.
2. **Or** remove the saved login, then sign in as `sazidislam2020` when git prompts:
   ```powershell
   git credential-manager github logout abirulislam-ops
   # or: cmdkey /delete:git:https://github.com
   git push origin main   # a browser sign-in window opens -> log in as sazidislam2020
   ```

Agents: do **not** paste tokens or passwords into commands. If the push returns 403, stop and ask the owner to do step 1 or 2.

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
create the webhook, run 0027, fill in the payment settings. GitHub: `abirulislam-ops` was invited as a collaborator;
the push works once that account accepts the invite.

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

## Still open

Full list with file:line in [docs/AUDIT_2026-12-05.md](docs/AUDIT_2026-12-05.md). Everything in its "Still open" list
is now fixed in the commits above, once 0026/0027 are run and the functions deployed. Expected task outputs stay
visible to students on purpose: they're the target the student codes toward, and grading now runs on the server.
