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
- the host-name commit: `supabase/migrations/0025_host_name_without_email.sql` (**already run on the live DB on 2026-12-05**; 10 classes had the host's email as host_name)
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

Revenue includes demo-payment rows until a real gateway replaces `activate_demo_subscription`.

## Still open (not in this push)

Full list with file:line in [docs/AUDIT_2026-12-05.md](docs/AUDIT_2026-12-05.md). The next change is a DB migration
(`supabase/migrations/0026_*.sql`, run in the Supabase SQL editor or via `supabase db push`) for these:
- students can pass tasks by forging `output` (answers are readable)
- the 0019 policy "Staff can award points" lets any teacher award points to anyone
- teachers can edit any course's tasks / `is_free`
- paid modules gated only in the UI
- `unlock_certificate` free + no `search_path`
- signup name lost when email confirmation is on
- a teacher's manual pass doesn't trigger course completion (needs an AFTER UPDATE trigger)

Other open items: the payment page is demo-only, the `execute-code` edge function isn't deployed (runs fall back to public Judge0), `public/sw.js` caches everything forever, the simulation has no touch controls, and the landing footer links are `#`.
