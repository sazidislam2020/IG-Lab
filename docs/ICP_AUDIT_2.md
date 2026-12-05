# Ignite Lab audit against the ICP, round 2

Date: 6 December 2026. Second check of the app against `docs/ICP.md`, after the fixes in commit `a6b1532` (and the
email work since). The first audit is `docs/ICP_AUDIT.md`.

How it was checked:
- **Live site:** ig-lab-phi.vercel.app, signed out, on desktop and phone width (375 px). Pages checked: home,
  `/try`, `/pricing`, `/schools`, `/signup`.
- **Live database (read only):** courses and tasks, plans, coupons, partners, school requests, payments, analytics
  events and site settings.
- **Code:** the sign-up-to-trial path, the funnel events, the Robot Lab lessons, the Learning Engine, and the
  build size.

I couldn't check pages behind sign-in in the browser (dashboard, labs, Library); those were checked in code only.

Severity: **High** = blocks a segment from buying, or a promise a buyer will find broken. **Medium** = loses a lot
of buyers. **Low** = polish.

## Summary

The website now speaks to all four segments. Since round 1 it has:
- open sign-up, with email confirmation as the only check;
- "I am a…" with class, phone and school on sign-up;
- Bangla;
- `/try` tasters you can use without signing up;
- a parent page and a weekly report;
- a `/schools` page with a pilot form;
- WhatsApp contact;
- link previews and funnel tracking.

Every High and Medium finding from round 1 is fixed or mostly fixed (table below).

The gap has moved from **the shop window** to **what's behind it**. The site promises a class 6–10 robotics and AI
path, olympiad practice and job-ready data practice. The live database has 2 general courses with 9 tasks between
them. A school pilot, or a parent on day 2 of the trial, would find this quickly.

Top 5 now:
1. **Content:** build the three paths the ICP needs: class 6–10 robotics/AI, olympiad practice, job-ready data (N1).
2. **The "Start free 7-day trial" button doesn't start a trial.** After sign-up you land on the Free plan and have to
   find the trial on the pricing page (N3).
3. **Check that the Robot Lab lessons are at class 6–10 level.** The lesson titles read like an engineering course
   (N2).
4. **Get a trial to the phone faster.** About 450 KB of compressed code loads before the home page shows (N6).
5. **Turn on the sales tools that exist but aren't used yet:**
   - coupons: none created;
   - partners: none set up;
   - Meta Pixel and Google Analytics: no IDs set;
   - club pack: no price shown.

   The ICP's go-to-market steps depend on these (N8, N9).

## Round 1 findings: where they stand

| # | Round 1 finding | Now |
|---|---|---|
| H1 | Manual approval before anything works | **Fixed.** Email confirmation is the only check |
| H2 | Home page speaks only to coders | **Fixed.** Sections for parents, schools, job seekers, teachers |
| H3 | Schools can't reach us | **Fixed.** WhatsApp buttons, `/schools` request form, pilot steps |
| M1 | No Bangla | **Fixed.** Language switch on public pages and in the app |
| M2 | Can't see the product before sign-up | **Fixed.** `/try`: robot arm, code, data, quiz, lesson preview |
| M3 | No free taste of the Robot Lab | **Fixed.** The `/try` robot arm, plus a taster in the lab |
| M4 | No parent view | **Fixed.** Parent account, child code, weekly email |
| M5 | Sign-up doesn't ask who you are | **Fixed**, except Google sign-in (see N5) |
| M6 | No analytics | **Partly.** Own funnel events work; Pixel/GA IDs are empty; some funnel steps missing (N7) |
| M7 | No link previews | **Fixed.** OG tags and image |
| M8 | School buying depends on super admin | **Fixed for pilots.** Request form plus admin pilot start; no quote/invoice page yet |
| M9 | Teachers can't export progress | **Fixed.** CSV export |
| M10 | No referral tracking | **Built, not used.** 0 partners set up (N9) |
| L1–L8 | Wording, badges, trial placement, claims, footer year, course fit | **Fixed**, except L8 (course fit), which is now N1 |

## High

### N1. The content doesn't back the promises
- **Seen (live database):**
  - Only two courses: **Python Fundamentals** (4 modules, 7 tasks) and **Web Development Basics** (2 modules,
    2 tasks), both free.
  - 9 tasks in all.
  - No robotics or AI course for class 6–10, no olympiad practice path, no data/SQL/Excel course.
- **Promised on the site:**
  - Home: "Courses with graded tasks", "Made for students in class 6–10".
  - `/schools`: "Robotics, AI, coding and data lessons for class 6 to 10" and "Skills for olympiads".
  - Data section: "Real tables and real questions… Your answers are checked".
- **Hurts:**
  - A: the parent who starts the trial sees two general courses.
  - B: a pilot school runs out of material in the first week, and the progress report at day 30 has little in it.
  - D: same as B.
  - C: no data course; the labs are there, but nothing guides the learner through them.
- **Fix:** build three paths, in this order:
  1. **Class 6–10 robotics and AI**, tied to the new ICT textbook topics. Use the robot arm, simple Python and
     "what is AI" tasks. Aim for about 8–10 modules.
  2. **Job-ready data:** SQL → Sheets/Excel → Python (pandas) → Power BI, with graded tasks on the existing labs.
  3. **Olympiad practice:** robot-arm challenges and coding puzzles at contest level.

  Until the first path exists, soften the `/schools` copy ("lessons being added every month"), and run pilots with
  material you prepare by hand.

### N2. Robot Lab lessons read like an engineering course
- **Seen:** the 10 lessons in `src/robot/lessons.js` are titled "Forward kinematics", "Inverse kinematics",
  "MOVEJ and MOVEL", "Speed, acceleration and velocity profiles", "Servo control: tuning the loop", "Payload and
  torque", and so on. That fits university or industrial-robotics students.
- **Hurts:** A and B. Robotics is the headline for class 6–10, and these titles would put off a class 7 student and
  their parent. (I read the titles only. Check the lesson text before deciding.)
- **Fix:** add a beginner track first: "Move one joint", "Pick up a block", "Draw a shape", "Your first program",
  "Repeat with a loop". Keep the current lessons as an advanced track for olympiad and older students. Show both
  tracks with the class level on each.

## Medium

### N3. "Start free 7-day trial" doesn't start the trial

**Fixed 6 Dec 2026:** the dashboard now shows "Your free 7-day trial is ready" with a **Start my free trial** button at the top (tracked as `trial_started` from `dashboard`).

- **Seen:**
  1. Every "Start free 7-day trial" button on the home page goes to `/signup`.
  2. After signing up and confirming the email, the person lands on `/dashboard` (`emailRedirectTo` in
     `src/contexts/AuthContext.jsx`) on the **Free** plan.
  3. The dashboard says a trial is available and shows a "See plans" button (`src/pages/Dashboard.jsx:172`).
  4. The trial starts only after a second click on `/pricing` or `/my-plan`.
- **Hurts:** all segments. The trial is the ICP's main hook, and some people will never find the second click.
  Today you can't see how many, because there's no event for it (N7).
- **Fix:** start the trial automatically the first time a new account opens the dashboard, or put a one-click
  **Start my free trial** button on the dashboard itself. Track both.

### N4. The welcome email arrives before the account is confirmed

**Fixed 6 Dec 2026** (migration 0032, live): the welcome email goes out when the email is confirmed, and an `email_confirmed` funnel event is recorded.

- **Seen:** right after sign-up, two emails arrive together: "Confirm your email" and "Welcome… your account is
  ready". The welcome email also goes to people who never confirm. I saw this in the live test on 6 December.
- **Hurts:** all segments. Two emails at once is confusing, and "ready" is wrong until they click confirm.
- **Fix:** queue the welcome email when the email is confirmed (when `auth.users.email_confirmed_at` is first set),
  not at sign-up.

### N5. Children need an email address to sign up
- **Seen:**
  - Email and password are the only way in: no Google sign-in, no phone sign-in.
  - `/schools` says students need "An email address to sign up".
  - The parent flow links a child who already has their own account.
- **Hurts:** A and B. Many class 6–8 students don't have their own email. Schools then have to create addresses, or
  students use a parent's.
- **Fix:**
  - Add **Google sign-in**: many students have a school or family Google account.
  - Later: let a teacher create student accounts from a class list (name plus a generated login), and let a parent
    create a child account from the parent page.

### N6. Heavy first load on phones
- **Seen:**
  - The main code file is about **1.5 MB (448 KB compressed)**, and every page loads it, including the home page.
  - Only one route is loaded on demand (`lazy(` appears once in `src/App.jsx`). The admin, teacher and lab pages
    all ship to every visitor.
- **Hurts:** A and C, who reach us from Facebook on a phone, often on mobile data. The ICP says the phone experience
  decides sign-ups. It also undercuts the `/schools` promise that "It works on old lab PCs".
- **Fix:**
  - Load the admin, teacher, project-editor, lab and certificate pages only when they're opened (`React.lazy`).
  - Keep the home page, `/try` and sign-up light.
  - Then test on a mid-range Android on 4G and on an old Windows PC with Chrome before keeping the "old lab PCs"
    line.

### N7. The funnel is missing the steps that matter
- **Seen:**
  - Events are recorded for page views, `/try` use, `signup_done`, `trial_started`, `checkout_view`,
    `payment_submitted`, `school_form_sent`, `parent_linked` and `contact_click`.
  - There's no event for **email confirmed**, **first task passed** (activation) or **payment confirmed by admin**.
  - So far the live table has only view events (37 in all).
  - `meta_pixel_id` and `ga_measurement_id` are empty in Site settings, so Facebook ads can't optimise for
    sign-ups.
- **Hurts:** the ICP's step 7 (trial-to-paid by segment, monthly vs yearly mix) and any paid ads to parents.
- **Fix:**
  - Add events for email confirmed, first task passed, trial ended, payment confirmed and plan renewed (the last
    three can be written server-side).
  - Show trial-to-paid by account type in Admin → Growth.
  - Set the Pixel ID before the first ad campaign.

### N8. The ICP's pricing suggestions aren't set up
- **Seen (live):**
  - **No coupons at all.** No student discount and no seasonal coupons (ICP recommendations 5 and 6).
  - **No lower school tier** for Bangla-medium schools (recommendation 3). The only school plan is ৳4,788 a year
    per student.
  - **Club pack:** "Ask us for the price" (`/schools`), so there's no number to compare.
  - **Fixed 6 Dec 2026:** the parent section had ৳899 a month only; a yearly line was added under it ("Or ৳8,990 for the whole year: about what 3 months of offline robotics classes cost"). The ICP's strongest line, "৳8,990 a year, about what 3 months of
    offline robotics costs", isn't used (recommendation 2).
- **Hurts:** B2 (Bangla-medium schools), C (students wait for a discount), A (the yearly plan isn't pushed).
- **Fix:**
  - Create a student coupon and a January "new school year" coupon in Admin.
  - Add a published club-pack price (for example a 10-seat minimum at the school rate).
  - Add the yearly line to the parent section.
  - Decide on a "Lab only" school seat at ৳99–৳149.

### N9. Go-to-market tools are built but unused
- **Seen (live):** 0 partners, 0 school requests, 0 payment requests, and 10 active accounts (all students). The
  partner programme is advertised on the home page ("earn when you refer students"), but no partner exists to
  join it.
- **Hurts:** D, and the ICP's steps 2, 3 and 6 (school pilots, olympiad workshop, 5–10 teacher partners).
- **Fix:** this is outside the website:
  - set up the first 3–5 partners with codes;
  - start the 15 buyer conversations (ICP step 1);
  - book the first pilots.

  Until there's a partner page, the "earn when you refer" line should send people to WhatsApp.

### N10. The Data Lab promise needs ready questions
- **Seen (code):**
  - The Learning Engine has SQL, Sheets, Python and Power BI labs.
  - Its first screen says "No books yet" and offers "Import a book".
  - I couldn't sign in to see whether a starter book with data questions is loaded for new users.
- **Hurts:** C. Segment C is promised "Real tables and real questions… Your answers are checked". An empty Library
  breaks that on the first visit.
- **Fix:** check signed in. If it's empty, ship a starter "Job-ready data" book with 20–30 graded questions on a real
  Bangladeshi-style dataset (sales, bKash-like payments, school results), and open it by default.

## Low

- **L-a. Old settings in the database (not a problem).** Checked again: Site settings already hides them, so admins can't edit them by mistake. Original note:
  - Examples: `hero_badge` "Free robotics education platform", `cta_subtitle` "Join 500+ students…",
    `footer_copyright` "© 2025", and the `feature_1..6` texts.
  - The new home page doesn't use them, but an admin editing them will expect a change.
  - Hide them or delete them.
- **L-b. No contact email.** `footer_contact_email` is empty, so the only contact is WhatsApp. Principals and schools
  often want an email address for quotes and invoices. Set one (a Gmail is fine until there's a domain).
- **L-c. Sign-up offers Class 1–5.** The ICP's anti-ICP says under about 9 years is not a fit. Keep the options, but
  maybe show a note for class 1–4, or record it as a signal.
- **L-d. Unproven lines.** Check these before a school asks:
  - "Works on phone and laptop": the Robot Lab on a small phone;
  - "It works on old lab PCs": see N6;
  - "Within one working day we set up a pilot": needs someone to answer the form.
- **L-e. No quote or invoice page for schools.** `/schools` says "We send an invoice for the year". Today that's
  done by hand. Fine for the first schools; make a printable quote later.

## Works well for the ICP (keep)

- The home page: one clear headline, the live 3D arm, a section per segment with ICP messages, and the trial in the
  hero.
- `/try` with no sign-up: a robot arm with forward and inverse kinematics demos, plus code, data and quiz tasters.
- `/schools`: a pilot process in 4 steps, a FAQ that answers ICP objections (old PCs, training, payment), and the
  request form.
- Sign-up with "I am a…", class, WhatsApp number and school, which is enough to segment.
- bKash/Nagad, the yearly option, single passes, bundles and the package builder.
- Bangla switch on every public page.
- The phone layout: no sideways scroll at 375 px, and the trial is near the top.
- All app and sign-in emails are now editable in Admin → Emails, with the site's design.

## Suggested order

1. **This week (small):** N3 trial on the dashboard, N4 welcome after confirmation, L-b contact email, L-a hide old
   settings, the yearly line for parents (N8).
2. **Before ads or pilots:**
   - N7 funnel events and the Pixel ID;
   - N6 load pages on demand, then test on a real phone and an old PC;
   - N8 coupons and a club-pack price;
   - soften the `/schools` lesson claim until N1 has content.
3. **Next 4–6 weeks (the big one):** N1 the class 6–10 robotics/AI path and the job-ready data path, N2 a beginner
   Robot Lab track, N10 the starter data book.
4. **Alongside:** N5 Google sign-in, N9 first partners and pilots (people work, not code).
