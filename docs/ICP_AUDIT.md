# Ignite Lab audit against the ICP

Date: 5 December 2026. Checks the app against `docs/ICP.md` (four segments: A parents of class 6–10 students, B private schools, C university students and job seekers, D teachers and clubs).

How it was checked: the code in this repo (routes, sign-up, pricing, school seats, teacher pages, migrations) and the live site (ig-lab-phi.vercel.app) signed out, on desktop and on a phone-sized screen (375 px). Pages behind sign-in (courses, robot lab, Learning Engine) were checked in code only. The live course list is in the database and was not checked.

Severity: **High** = blocks a segment from buying. **Medium** = loses a lot of buyers. **Low** = polish.

## Summary

The product fits the ICP well: robot lab, data labs, graded tasks, school licences with join codes, a 7-day trial and bKash pricing are all there. The gaps are on the way in: who the site talks to, how fast someone can try it, and how a school or parent can reach us.

Top 5 to fix first:
1. Every new sign-up waits for an admin to approve it before it can do anything, including starting the free trial (H1).
2. The home page talks only to students who code. Parents, schools and job seekers don't see themselves (H2).
3. Schools have no way to contact us from the pricing page (H3).
4. No Bangla anywhere (M1).
5. No tracking, so we can't measure trial-to-paid by segment, which the ICP's go-to-market plan depends on (M6).

## High

### H1. New accounts must be approved by hand before they can use anything
- **Seen:** new profiles start as `pending` (`supabase/migrations/0001_init_schema.sql:29`; the sign-up trigger in `0026_security_and_manual_payments.sql:118` doesn't change that). `src/components/ProtectedRoute.jsx:24` shows "Account Pending Approval" for every signed-in page. The trial button needs `isApproved` (`src/pages/billing/Pricing.jsx:53`, `src/components/FeatureGate.jsx:38`), and so does joining a school with a code (`src/pages/billing/MyPlan.jsx:360`).
- **Hurts:** all segments. A parent signs up at 9 pm on Facebook ads and can't try anything until an admin wakes up. The 7-day trial, the ICP's main hook, sits behind this wait. For schools, every student who types the join code also waits for approval.
- **Fix:** approve students automatically (keep manual approval only for teacher/admin roles), or at least auto-approve anyone who joins with a valid school code. If approval must stay, say on the sign-up page how long it takes and offer WhatsApp.

### H2. The home page speaks only to students who code
- **Seen (live):** hero "Code. Build. Ship robots." and "students write real code". Nothing addresses parents, schools or job seekers. The Data Lab (SQL, Excel, Python, Power BI), the main hook for segment C, appears only in the hidden meta description, not on the page. The ICP's buying triggers (new ICT/AI/robotics textbook content, olympiads, jobs) are not mentioned.
- **Hurts:** A (the parent pays but isn't spoken to), B (no school section on the home page), C (doesn't learn the data labs exist).
- **Fix:** add short sections, or separate pages, for "For parents", "For schools" and "Data skills for jobs", each using the ICP messages (for example "Robotics and AI are coming to class 6–10 textbooks", "SQL, Excel, Python and Power BI practice for ৳299 a month"). Mention the 7-day trial in the hero.

### H3. Schools can't reach us from the pricing page
- **Seen (live):** "For schools and teams" on `/pricing` has no button. The "Contact us" link only shows when `footer_contact_email` is set (`src/pages/billing/Pricing.jsx:247`), and it isn't set on the live site: no contact link was found on the page. The home page footer has no contact either. A WhatsApp number exists, but only on the login page (`src/pages/Login.jsx:154`).
- **Hurts:** B and D, the biggest deals.
- **Fix:** set the contact email in Admin, and add a WhatsApp button and a short "Book a school demo" form (name, school, role, phone, number of students) that lands in the admin panel. Put it on the home page too.

## Medium

### M1. English only, no Bangla
- **Seen:** no Bangla text anywhere in `src` (the only Bangla character used is ৳). `index.html` is `lang="en"`.
- **Hurts:** A (many parents, especially in Bangla-medium schools, prefer Bangla), B2 (Bangla-medium schools), D (teacher groups). C copes with English.
- **Fix:** start with Bangla versions of the home page, pricing, checkout instructions and the "parents" and "schools" pages. A full app translation can come later.

### M2. Visitors can't see the product before signing up
- **Seen:** `/courses`, `/learn` (the free Library), `/sandbox` and `/simulation` all need sign-in (`src/App.jsx`). Combined with H1, a visitor sees no real lesson, lab or robot until approved.
- **Hurts:** A (the parent wants to judge it first), C (the free Library is meant to be the lead magnet, but it's locked behind sign-up).
- **Fix:** a public course catalogue, a public demo of the robot arm (a short video or a read-only scene), and one free public SQL or Excel challenge.

### M3. No free taste of the Robot Lab
- **Seen:** the Free plan has no Robot Lab at all (`/simulation` is fully behind `FeatureGate feature="robot_lab"`). The only way to try it is the trial, which needs approval (H1).
- **Hurts:** A. Robotics is the headline promise ("Ship robots."), but a free user can't move the arm once.
- **Fix:** let Free users open the first robot lesson or a few minutes of jogging, then show the upgrade card.

### M4. No parent view
- **Seen:** no parent or guardian role, no progress email, no report anywhere in the code.
- **Hurts:** A. The parent pays but can't see whether the child is learning, which the ICP lists as a main pain ("hard to judge if the child is actually learning").
- **Fix:** a weekly progress email to a parent email entered at sign-up or in My plan (tasks passed, time spent, certificates). The email outbox already exists.

### M5. Sign-up doesn't ask who you are
- **Seen:** sign-up asks only name, email and password (`src/pages/SignUp.jsx`). No "I am a parent / student / teacher / school", no class or grade, no phone number. No Google sign-in.
- **Hurts:** all segments. We can't tell segments apart, route parents to a parent page, or follow up schools by phone. Many students in Bangladesh use Google accounts and phones more than email.
- **Fix:** add one "I am a…" choice, class/grade for students, and an optional phone number (with WhatsApp follow-up). Consider Google sign-in.

### M6. No analytics or tracking
- **Seen:** no analytics script in `src` or `index.html` (no GA, Meta Pixel, PostHog or similar).
- **Hurts:** the ICP's go-to-market step 7 (track trial starts, trial-to-paid and the monthly vs yearly mix per segment) can't be done. Facebook ads to parents can't be optimised without a pixel.
- **Fix:** add a privacy-respecting analytics tool and events for sign-up, approval, trial start, checkout, payment confirmed and school code joined, tagged with the segment from M5. Mention it in the privacy policy.

### M7. No link previews for sharing
- **Seen:** `index.html` has no Open Graph tags. When someone pastes the link in Facebook or WhatsApp, the main ICP channels, there is no image or proper description.
- **Fix:** add `og:title`, `og:description`, `og:image` (a robot arm image) and a Twitter card. Better still, give each audience page its own.

### M8. School buying depends on the super admin
- **Seen:** only the super admin can create a school licence (`src/pages/billing/SchoolSeats.jsx:47`). There is no pilot or trial for a school, no invoice or quote page, and no club pack.
- **Hurts:** B and D. The ICP recommends 30-day class pilots and 10–30 seat club packs.
- **Fix:** for now, a written pilot process (the admin creates a 30-day licence with an end date; the code already supports that). Later, a school request form that creates a draft licence and a printable quote.

### M9. Teachers can't export or report progress
- **Seen:** the teacher pages list students, passed tasks and points (`src/pages/TeacherStudents.jsx`), but there is no download or report. Robot Lab and Data Lab progress don't show for teachers.
- **Hurts:** B (a principal needs a report to renew), D.
- **Fix:** a CSV export of students' progress, and a one-page class report for pilots.

### M10. No referral or partner tracking
- **Seen:** coupons exist, but no referral codes or teacher-partner commissions.
- **Hurts:** D. The ICP's go-to-market step 6 (5–10 teacher and club partners with referral coupons).
- **Fix:** short term, one coupon per partner and count its redemptions (the coupon system already records them). Later, proper referral credit.

## Low

- **L1. Mixed messages about "free".** The hero badge says "Free robotics education platform" and the stat says "100% Free Core", but the Robot Lab is paid only. Change to "Start free" wording so parents don't feel tricked.
- **L2. Two "Most popular" badges on the home page.** Pro and All Access both say "Most popular" on the home page (live), while `/pricing` says Pro "Most popular" and All Access "Best value". Match the home page to `/pricing`.
- **L3. On a phone, the trial is far down `/pricing`.** It starts about 1,930 px down, after three tall plan cards (measured at 375 px). The school section is about 3,000 px down. Put a short "Try everything free for 7 days" line near the top.
- **L4. The "trusted by" strip lists our tech stack** (Supabase, Vercel, Three.js, Judge0, GitHub). Parents and schools don't know these names. Replace it with school names, olympiad results or real numbers once we have them.
- **L5. Unchecked claims.** "500+ students" and "7 languages" on the home page (the sandbox lists 5 languages). Check them against real numbers; schools may ask.
- **L6. Footer says © 2025.**
- **L7. The hero code sample** (`from ignite import Robot`) may not match how the robot lab is really programmed. Use a real snippet so it doesn't confuse students.
- **L8. Seeded courses are general** (Python Fundamentals, Web Development Basics in the migrations). Check the live catalogue for the ICP's needs: a class 6–10 robotics/AI path tied to textbook topics, an olympiad practice path, and a "job-ready data" path (SQL → Excel → Power BI).

## Works well for the ICP (keep)

- bKash/Nagad in taka, with clear payment steps on `/pricing` and email at each step.
- A 7-day All Access trial with no payment details (once H1 is fixed).
- Single passes from ৳149, bundles, and a package builder that points to the cheaper bundle.
- Yearly pricing ("2 months free") and USD for families abroad.
- School licences with join codes and seat management.
- A mobile layout for the Robot Lab (`src/pages/robotlab/robotlab.css:266`), and a phone-friendly pricing page.
- Nothing is deleted when a plan ends, and there's a 3-day grace period.

## Suggested order

1. H1 auto-approval, H3 contact/WhatsApp on pricing and home, L1/L2 wording fixes (small, fast).
2. H2 audience sections, M7 link previews, M6 analytics plus M5 "I am a…" (needed before spending on ads).
3. M2/M3 public demo and a free robot taste, M4 parent email.
4. M1 Bangla pages, M8/M9 school pilot pack and reports, M10 partner coupons.
