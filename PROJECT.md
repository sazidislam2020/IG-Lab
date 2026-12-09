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

## 2026-12-07: three course books as courses, course pages, weekly live classes (pushed; 0033 and 0034 run)

The books in `C:\Abir\Ignite Lab\Courses` are now three courses: **Python Starter (Beginner)**, **Python for Data
Analysis (Intermediate)** and **Olympiad Coding Puzzles (Expert)**. Each is 8 weeks; every week has a **live** module
(the weekly online class) and a **classwork** module with that chapter's graded tasks; week 8 is the **boss** module.
Weeks 1 and 2 are free. 75 tasks in total.

- Data: `scripts/course-books/books.py` (from the books' task cards and answer keys). `build.py` runs every
  answer-key solution, checks it prints the expected output under the grader's rule, checks no starter code already
  passes, and writes `supabase/migrations/0034_course_books.sql` (and copies the PDFs to `public/course-books/`). Edit
  `books.py` and re-run (`python -I scripts/course-books/build.py`, `--offline` reuses checked outputs); don't edit the SQL.
- Book 2 chapters 3–8 use pandas, which the plain Judge0 Python doesn't have. Those 18 tasks use the new language
  **`python-data`**, which runs on Judge0's "Python for ML 3.12.5" (`extra-ce.judge0.com`, language 31; pandas 2.2.3,
  matplotlib). Optional overrides: `JUDGE0_DATA_URL`, `JUDGE0_DATA_LANG`.
- Weekly classes: Create class has **Repeat every week**: one class per live module from the chosen week to the end of
  the course, 7 days apart, each titled and described from its module. The task page now shows expected output with
  its spacing (pandas tables), and Admin → Courses offers `python-data` as a task language.
- Tested: 0001–0034 on PGlite (0033 and 0034 each run twice), grading of right and wrong output, RLS as a student and a teacher;
  pages in a local preview with an in-memory Supabase (`.claude/preview/`, not committed).

### Course pages, course books for everyone, enroll celebration (same day, same state)

- **Course landing page** at `/course/<id>`, open to everyone: cover (uploaded or drawn in the course colour), tagline,
  facts (weeks, weekly live class, tasks, free weeks, certificate), who it's for, learning outcomes, week-by-week
  outline, teacher card and the items. Signed out, Enroll goes to sign-in and back (`?enroll=1` finishes it); signed
  in, it enrolls and opens the course.
- **Home page**: a "Courses" section with a card for every published course (ordered by "Order on home page"), and a
  Courses link in the header. Header links work from course pages too, and show "My dashboard" when signed in.
- **Enroll celebration**: joining from the course page, the course list or `/course/<id>` opens the course with
  `?welcome=1`: confetti and the congratulation card, then each free feature in a gift box the student taps open, one at
  a time, then Start learning (goes to the first task). Esc/Skip close it; reduced motion turns the animation off.
- **Super admin → Admin → Courses → (course) → Course page and items** (`/admin/courses/<id>/page`): page fields,
  outcomes, published switch, and the four items: (1) guide book PDF, (2) congratulation card (title, message with
  `{name}`/`{course}`, signed by, picture), (3) teacher's profile card (name, role, about, photo), (4) syllabus PDF (if
  none is uploaded, a syllabus PDF with the outcomes and weeks is made on the fly). Also the course book PDF and the
  free features list (empty = made from the course). Uploads go to the public `course-files` bucket (super admins
  only, 25 MB, PDF/PNG/JPEG/WebP). Live preview of the card and teacher card; "Preview enrolling" plays the celebration.
- **Who sees what**: the public page and `public_courses()` give everything except the guide book and the
  congratulation card; enrolled students and staff see those on the course page. The guide's URL is in a public
  bucket, so it's unlisted, not secret.
- **Learning Engine** (`/learn`) is now open to everyone. The library has a "Course books" shelf with each published
  course's book; Read downloads the PDF once into the reader's library. `/learn?book=<course id>` opens it straight away
  (the course pages' Read buttons use this). The labs still need Data Lab (locked when signed out). Rebuilt into
  `public/learning-engine/`; the engine change is in `../learning-engine` (`src/lib/host.js`, `src/pages/Library.jsx`,
  `src/styles.css`), not committed there yet.
- Migration **0033_course_pages.sql**: page columns on `courses` (all optional, `published` defaults to false, so
  existing courses stay off the home page until a super admin publishes them), the `course-files` bucket and policy,
  and `public_courses(p_id)` (anon and signed in). 0034 publishes the three new courses with their books.
- Not done: course text itself (titles, outcomes, week names) is in English only; the Learning Engine's own labels are
  English only, as before. Admins (not only super admins) can still change course rows through the existing table
  policy; only the editor page and uploads are super-admin only.

### Setup (owner, in this order)

1. Deploy the runner change: `npx supabase functions deploy execute-code --project-ref eldhuxylyduicwjwofmy` and
   `npx supabase functions deploy submit-task --project-ref eldhuxylyduicwjwofmy`. Until then, Run works on
   `python-data` tasks (the browser falls back to Judge0 directly) but Submit says the runner failed and saves nothing.
2. Run `supabase/migrations/0033_course_pages.sql`, then `0034_course_books.sql` (ask first: 0034 adds the three
   courses for every student at once and puts them on the home page). **Done 2026-12-07, but** the courses had been
   made earlier by the old version of the file, so their pages stayed empty and unpublished. The current 0034 fills
   an empty page in (and never touches an edited one). Re-run on live 2026-12-07: the three courses are published
   with their pages and books; the two older courses are unchanged (unpublished).
3. Deploy the site (push): the PDFs in `public/course-books/` and the rebuilt `public/learning-engine/` go with it.
4. Super admin: Admin → Courses → each course → **Course page and items**: add the teacher card, guide book and,
   if wanted, a congratulation card and syllabus PDF.
5. Teachers: open each course's week 1 live module → Live classes → Schedule a class → tick **Repeat every week**.
   A module that asks for a longer class keeps it (Expert week 8, the mock contest, is scheduled at 90 minutes).

## 2026-12-08: drone lab in the Robot Lab (pushed)

A second machine in the Robot Lab: students program a drone in Python, at `/simulation/drone` (same `robot_lab`
feature; a "Robot arm | Drone" switch sits in both lab headers). No migration, no function deploy.

- **Code:** `src/drone/` (sim.js flight model and collisions, missions.js, view.js three.js room, python.js runner,
  lab.js glue), `src/pages/dronelab/` (page, Missions / Code / Fly tabs), strings in `src/i18n/strings/drone.js`.
- **Python:** Skulpt (MIT, npm `skulpt` 1.2.0) runs in the browser. It loads only when the drone page opens
  (~230 KB gzipped, two files served as assets). Drone commands pause the program until the move ends. A loop that
  runs 4 s without a move command is stopped with a "loop never ends" message.
- **Commands:** takeoff, land, forward/back/left/right, up/down, turn_left/turn_right, fly_to, hover, drop,
  set_speed; sensors height, distance_ahead, color_below, position, heading, battery. All in cm, degrees, seconds.
- **8 missions:** take off and land; fly a square; hexagon with a loop; three hoops; stop before a moving wall
  (distance_ahead + while); deliver a parcel; find the red pad (shuffled each run); final course (needs a def).
  A mission counts only when a program flies it; progress is saved per device, like the arm lessons.
- **Free taster:** Fly, Code and mission 1; missions 2–8 locked.
- **Checked:** every mission's model answer flown headless (all pass, crashes caught, random layouts vary); real
  Python in the browser (mission 1 done end to end, syntax/name/type errors with line numbers, endless loop, crash
  banner); 1440 px and 390 px, English and Bangla; the robot arm page still works.
- **Not done:** a drone taster on `/try`, wind and hold-height (PID) missions.

## 2026-12-08: Drone Coding course and guide book (pushed; 0035 run)

A 4th course, **Drone Coding (Beginner)**, for class 6 to 8: 8 weeks, each with a live module (the class flies that
week's lab mission together) and a classwork module with 3 graded Python tasks (24 tasks, 860 points). Week 8 is the
boss week; weeks 1 and 2 are free. The server can't fly a drone, so graded tasks print flight plans or work out
numbers (time, distance, routes); the drone lab missions are the hands-on part.

- **Data:** `scripts/course-books/drone.py`. `build.py` now checks it with the other courses and writes
  `supabase/migrations/0035_drone_course.sql` (0034 is unchanged). Edit `drone.py` and re-run `build.py`.
- **Guide book:** `scripts/course-books/drone-guide/build_guide.py` writes the 31-page PDF
  `public/course-books/IgniteLab_4_Drone_Coding_Guide.pdf` (and a copy in `..\Courses` for review). It's the course's
  **guide book** (`guide_url`, the enrolled students' gift), not a public course book. It has the lab tour, a command
  card, one chapter per week (lesson, figure, mission walk-through, the week's graded tasks, try this, check yourself,
  common mistakes), an English–Bangla word list and a teachers' and parents' section with a 60-minute class plan and
  every mission answer. The mission answers are in `drone-guide/missions.py`; each was flown in the lab.
- **Tested:** every task's solution passes and no starter passes; 0001–0035 on PGlite, 0035 twice.
- **Access:** a course student without the `robot_lab` feature gets only the lab's free taster (mission 1). Decide
  whether this course's plan should include the Robot Lab.

### Setup (owner, after review)

1. Push (the PDF goes out with the site).
2. Run `supabase/migrations/0035_drone_course.sql` (ask first: it publishes the course on the home page for everyone).
   **Done 2026-12-08 by the owner**: the course is published (order 4) with 16 modules, 24 tasks and its guide book.
3. Super admin: Admin → Courses → Drone Coding → **Course page and items**: teacher card, cover, congratulation card.
4. Teacher: week 1 live module → Live classes → Schedule a class → **Repeat every week**.

## 2026-12-08: pick and drop in the drone lab and course (not pushed; 0036 not run)

- **Lab:**
  - New commands: `pick()` picks up the box under the drone (40 cm high or lower), `drop()` now drops whatever the drone
    carries, and `holding()` is a sensor.
  - Boxes hang under the drone on a winch line. Over a box, `color_below()` reads the box's colour.
  - The Fly tab has Pick up and Drop buttons.
  - Two extra missions, numbered after the 8 course missions so the course text and guide book stay right:
    - Mission 9, Pick and place: the yellow box goes onto the green pad.
    - Mission 10, Sort the boxes: needs a `def` and `color_below()`; the box colours swap on every run.
- **Course:** `supabase/migrations/0036_drone_pick_drop.sql`, written by `build.py`. Tasks marked `added(...)` in
  `drone.py` are skipped by 0035, so 0035 is unchanged.
  - New task in week 6: Pick-up plan, 30 points.
  - New task in week 8 (boss): Sorting plan, 40 points.
  - Weeks 6 and 8 now have 4 tasks: 26 tasks and 930 points in all.
  - It also updates the course description, the outcomes, the week's points and the module texts (the live class
    note names the extra mission). Each update only changes a row that still holds 0035's text, so admin edits stay.
- **Guide book:** rebuilt. It still has 31 pages and now covers:
  - a "Picking up" section in week 6;
  - extra-challenge boxes in weeks 6 and 8;
  - `pick()` and `holding()` on the command card;
  - the answers to missions 9 and 10.
- **Tested:**
  - Every solution passes and no starter passes.
  - 0036 ran on PGlite after 0001–0035, twice, with an admin edit kept.
  - Missions 9 and 10 were flown with real Python in the browser (and headless runs of mission 10 with 4 seeds).
  - The page was checked at 390 px in Bangla.
- **Owner, after push:** run `supabase/migrations/0036_drone_pick_drop.sql` on live (ask first).

## Still open

Full list with file:line in [docs/AUDIT_2026-12-05.md](docs/AUDIT_2026-12-05.md). Everything in its "Still open" list
is now fixed in the commits above, once 0026/0027 are run and the functions deployed. Expected task outputs stay
visible to students on purpose: they're the target the student codes toward, and grading now runs on the server.

## 2026-12-09: course art, branded PDFs, Industrial Drone published (pushed `1ce5f74`; 0038 run)

- **Course art** for all six courses (`public/course-art/<key>/`: cover, congratulation picture, guide book cover),
  **branded syllabus PDFs** for all six, **new guide books** for courses 1 to 3, and guide books 4 to 6 re-covered.
  Made by `scripts/course-books/brand/` (`render.py`, `syllabus.py`, `guide13.py`). Migration `0038_course_art.sql`
  (run on live) fills `cover_url`, `syllabus_url`, `congrats_card.image_url` and, for courses 1 to 3, `guide_url`.
- **Landing:** Industrial track section (`src/components/landing/IndustrialTrack.jsx`).
- **Industrial Drone Programming is published** on live (`courses.published = true`, by the owner's OK). It has
  no price of its own yet: weeks 2 to 8 open with any plan that has the `courses` feature (Courses, Starter, Pro,
  All Access, School); the drone lab needs `robot_lab` (Robot Lab, All Access, School). Week 8's "open the ROS view"
  step needs the ROS view (plan phase F), not built yet.
- **Industrial Robot Programming stays unpublished:** its lab missions for weeks 4 to 8 need the pen tool, tool
  data, the conveyor sensor `diPart` and the safety zone (plan phase C). Publish it after phase C.
- **Fix:** the enroll celebration's Next button could not be clicked (the spinning rays sat on top of it).
- **Later the same day: Industrial Robot Programming opened as a Beta** (migration `0039_course_beta.sql`, run on
  live by the owner's OK). New `courses.beta` flag (Admin -> Courses -> Course page and items) shows a Beta badge and a
  note with a WhatsApp "Report a problem" button. The robot course is `published = true, beta = true`; its weeks 4 to 8
  live class descriptions say the lab mission is still being added. Graded tasks (and so the certificate) work in
  every week. Turn Beta off once phase C is built and every mission runs.
- **Migration `0040_industrial_week1_free.sql` (run on live):** week 1 of both Industrial courses was found paid on
  live; it is free again, as the site and books say. Weeks 2 to 8 unchanged.
