# Admin / Teacher Panel — UI & Technical Audit (2026-12-05)

Walked through on the live site as super admin, at desktop (1366px) and mobile (375px):
Dashboard, Courses, Analytics, Users, Approvals, Audit Log, Site Settings, Designs, Teacher Dashboard, Submission Review, Live Classes, Profile.
Nothing was clicked that changes data. The live site was still running the pre-`f50d158` build.

## The root cause

There is **no shared admin layout or component library**. Every page builds its own header, container, cards, tables and buttons
from inline `style={{…}}` objects (Dashboard alone has 100 of them, Landing 115, SiteSettings 78, AdminCourses 72).
Inline styles can't hold media queries, so each page either ignores mobile or hand-rolls it. Everything below follows from that.

## Graphical problems

**1. Four different page headers.** The admin pages use four header styles:
- Dashboard: logo + search + email + Sign out
- Courses, Approvals, Teacher: logo + role pill + Sign out
- Users, Analytics, Settings, Designs, Classes: "← Dashboard" + title bar
- Audit Log, Profile: no bar, a breadcrumb inside the page

The logo, search and theme toggle appear on some pages and not others.

**2. No navigation between admin sections.** Every page is a dead end back to the Dashboard. There is no sidebar, so moving from Users to Courses takes two clicks and a page load. On desktop the bottom nav is hidden, so there's no nav at all.

**3. Inconsistent content width.** Most pages are centered at ~1000px, but Audit Log and Profile run edge to edge, and Teacher Review is narrower.

**4. The admin dashboard is only a launcher.** It's nine equal emoji tiles with a large empty area below. It doesn't show what needs attention: pending approvals, submissions to review, new sign-ups, revenue or recent activity.

**5. Emoji icons** (🧠 📡 📝 🎨 📊 👥 🔒 📋) sit next to the SVG `Icon` set. They render differently per OS, and "Certificates" and "Site Settings" both use 🎨.

**6. Course Management rows have seven same-weight pill buttons:** Free Course, Certificate ON, Certs, Teachers, Open, Edit, Delete. Toggles look like buttons, and Delete sits beside Edit with the same visual weight.

**7. Users table:** names are just the email prefix ("motaharrhd"), because the signup name is never saved (audit P2). Actions are unlabeled 🔑 and 🗑 icons, and the role chip looks like a dropdown. There's no pagination or sorting.

**8. Analytics:** eight identical KPI tiles, no charts, no trend over time, no date range. "Recent Activity" shows submissions from 89 days ago as the latest.

**9. Audit Log:** no filter, search or pagination. The "Details" column repeats the action name (`approve_user`). Only approvals and rejections are logged; course edits, role changes, deletes and settings saves are not.

**10. Profile, for an admin:** shows student stats (0 points, course progress) and has no way to edit your name or avatar.

## Mobile (375px)

| Page | What happens |
|---|---|
| Site Settings | **Broken.** The section menu doesn't collapse, so the form is squeezed into a one-word-wide column. |
| Users | The table overflows sideways. Status, Joined and both action buttons are off-screen. |
| Audit Log | The table overflows sideways. Target, Details and Time are off-screen. |
| Course Management | The title is squeezed by seven wrapping buttons, and the layout is ragged. |
| Bottom nav | Five items, OK. The "Approve" tab bounces plain admins (fixed in `f50d158`). |

## Technical / data problems

- **Teacher Dashboard "Pass Rate" is wrong.** The numerator counts passed rows among the *last 10 recent submissions*: it showed 0% while it was broken, and it's still capped at 10 rows. The denominator is all submissions. It shows 0% on live while Analytics shows 25% (`TeacherDashboard.jsx:147`). It should use a `count` query with `passed = true`.
- **Teacher Dashboard student list** makes 3 queries per student (N+1, `TeacherDashboard.jsx:55-83`). This gets slow fast.
- **Analytics loads every `points_ledger` row** into the browser to sum it (`AdminAnalytics.jsx:61`). It should be an aggregate RPC or a view.
- **No admin route is lazy-loaded.** The admin pages ship in the same 1.7 MB bundle every student downloads.
- **No confirmation or undo pattern.** Destructive buttons (Delete course, Delete user) use `window.confirm`/`alert`, and success feedback is inconsistent.
- **Revenue ৳0** and **ambiguous-embed bugs** are fixed in `f50d158` (not deployed yet).

## Proposed redesign (in order)

1. **Shared building blocks** in `src/components/admin/`:
   - `AdminLayout`: left sidebar on desktop (Overview, Users, Approvals, Courses, Teachers, Live Classes, Reviews, Analytics, Designs, Site Settings, Audit Log), collapsible drawer plus bottom nav on mobile; one top bar with search, theme and account menu.
   - `PageHeader` (title, description, primary action), `StatCard`, `DataTable` (sort, search, paginate; becomes stacked cards under 768px), `Badge`, `Button` (primary/secondary/ghost/danger), `ConfirmDialog`, `Toast`, `EmptyState`.
   - Styles in one CSS file with real media queries; keep the existing theme tokens.
2. **Admin Overview page:** "Needs attention" (pending approvals, submissions to review, unassigned teachers), KPIs with trend, sign-ups and submissions chart, recent activity.
3. **Rebuild pages on the layout:** Users (+ name edit, role menu, pagination), Courses (row actions in an overflow menu, toggles as switches), Site Settings (tabs/accordion on mobile), Audit Log (filters + cards on mobile), Analytics (charts + date range).
4. **Technical fixes:** pass-rate count, N+1 → one query or view, aggregate RPCs for analytics, `React.lazy` for admin routes, log every admin write to `audit_log`.
5. Then the same treatment for the **teacher** panel, then **student** pages.
