# Ignite Lab subscriptions: business design (proposal, 2026-12-05)

Status: **agreed 2026-12-05.** Decisions (section 9): BDT **and USD**; the prices below; keep **manual payments**
(bKash/Nagad for BDT, a method the admin fills in for USD); **7-day All Access trial**; the Learning Engine **Library
stays free** to read, labs locked; **school licences built now**. Database: `supabase/migrations/0028_subscriptions.sql`.

USD prices (monthly / yearly): Courses $4/$40, Code Lab $2/$20, Data Lab $3/$30, Robot Lab $3/$30, Live classes
$2/$20, Starter $5/$50, Pro $7/$70, All Access $9/$90, School $48 per seat a year. Custom packages use per-feature USD
prices with the same discounts.

## 1. What there is to sell

Checked in the code, not guessed:

| # | Sellable feature | Where it lives | What it costs us to run | Today |
|---|---|---|---|---|
| 1 | **Courses**: paid modules, graded tasks | `/courses`, `submit-task` function | Judge0 grading calls | Level 0 / modules marked free are open; the rest need "any paid plan" (`task_open_to()`) |
| 2 | **Code Lab**: code sandbox + projects (editor, ZIP export) | `/sandbox`, `/projects` | Judge0 per run | Free plan: 3 sandbox runs a day, enforced on the server (`register_sandbox_run`) |
| 3 | **Robot Lab**: 3D arm, teach pendant, robot programs, lessons | `/simulation` | Nothing (runs in the browser) | Admin switch: free / paid / teachers only |
| 4 | **Data Lab** (the Learning Engine): Library reader + practice books, SQL, Sheets, Python, BI labs | `/learn`, `public/learning-engine/` | Nothing (runs in the browser) | Admin switch: free / paid |
| 5 | **Live classes**: join scheduled classes (Jitsi) | `/classes` | Nothing much | Open to everyone |
| 6 | **Certificates** | course completion | Nothing | Sold one by one per course (`certificate_price`), paid by manual payment |

Not sellable (keep free, they drive engagement): sign-up, dashboard, leaderboard and points, profile.

There is **no AI feature** in the app, so there is nothing to meter as "AI runs". The only real per-use cost is
Judge0 (sandbox runs and task grading), so that is where usage limits belong.

Payments today: no gateway. Members send money by bKash/Nagad, type the transaction ID on `/payment`, and an admin
confirms it in Admin → Payments. A plan then runs for 30 or 365 days. Current plans (`site_pricing_plans`) are
Explorer (free), Builder ৳500/mo, Engineer ৳1,200/mo, Institution (custom), stored with prices as text.

## 2. The tier ladder

| Plan | Includes | Monthly | Yearly | Role in the ladder |
|---|---|---|---|---|
| **Free** | Free course modules, 3 code runs a day, 1 project, Data Lab Library (reading only), leaderboard | ৳0 | ৳0 | Hook. Shows every locked feature with an upgrade prompt |
| **Single passes** (pick one) | Courses ৳399 · Code Lab ৳199 · Data Lab ৳299 · Robot Lab ৳299 · Live classes ৳149 | see left | 10 × monthly | Low entry price for people who want one thing |
| **Starter** | Courses + Code Lab | ৳449 | ৳4,490 | "Learn to code" bundle |
| **Pro** ⭐ most popular | Courses + Code Lab + Data Lab + Live classes | ৳649 | ৳6,490 | The plan we want most people on |
| **All Access** | Everything, incl. Robot Lab, all certificates free, priority in live classes | ৳899 | ৳8,990 | Top tier and price anchor |
| **School / Team** | All Access per seat, managed by a teacher or school admin | ৳399 per seat / mo, min 10 seats, yearly only | — | B2B, the biggest single deals |

Why these numbers:
- **Anchoring.** All Access is shown first on large screens or with "worth ৳1,345" beside it (the sum of the single
  passes). ৳899 then reads as a 33% saving.
- **Decoy.** Pro at ৳649 sits close enough to All Access (+৳250 for Robot Lab and free certificates) that some
  Pro buyers move up, and far enough above Starter (+৳200 for two more features) that Starter buyers move up too.
- **Single passes stay small on purpose.** Two passes (for example Courses ৳399 + Code Lab ৳199 = ৳598) already
  cost more than Starter (৳449), so the page itself pushes people to a bundle.
- **Yearly = 2 months free** (pay 10, get 12, about 17% off). Better cash flow, less churn, and with manual
  payments it means one payment a year instead of twelve.
- **Upgrade paths.** Every locked screen says which plan unlocks it and the price difference. Upgrading mid-term
  credits the unused days of the old plan (pro-rated), so upgrading never feels like paying twice.

## 3. "Build your own package"

The member ticks features and sees a live price.

- Price = sum of each feature's monthly price, minus a discount by count: **2 features 10%, 3 features 15%,
  4 or more 20%**. Yearly = 10 × monthly.
- The builder always shows the nearest bundle when it is cheaper or equal, for example:
  "Courses + Code Lab + Data Lab = ৳762/mo. **Pro gives you these plus Live classes for ৳649.** Switch to Pro?"
- Check that bundles stay the better deal (monthly):

| Pick | Builder price | Matching bundle |
|---|---|---|
| Courses + Code Lab | ৳539 | Starter ৳449 |
| Courses + Code + Data | ৳762 | Pro ৳649 (has more) |
| Courses + Code + Data + Live | ৳837 | Pro ৳649 |
| All five | ৳1,076 | All Access ৳899 (has more) |
| Data Lab + Robot Lab | ৳538 | no bundle: this is where custom packages earn their keep |

- The super admin can switch the builder off, change each feature's price, the discount steps, a minimum price
  (suggested ৳199) and a maximum number of features per custom package.
- Custom packages still get certificates at the per-course price; only All Access includes them.

## 4. Trials, limits and renewals

- **7-day All Access trial**, once per account, no payment needed. When it ends the member drops to Free and sees
  what they lost ("reverse trial"). That loss is a stronger push than a feature list. Admin can change the length
  or turn trials off.
- **Usage limits** (all set per plan in the admin panel):
  - Code runs per day: Free 3, plans with Code Lab 300 (a fair-use cap that protects the Judge0 bill).
  - Projects: Free 1, Code Lab unlimited.
  - Live classes: Free can join 1 a month as a taster; Live classes feature unlimited.
  - Certificates: per-course price, free on All Access.
- **Renewals with manual payments.** There is no automatic charging, so: reminder emails 7 and 1 day before the end
  (the email outbox already exists), then a 3-day grace period, then back to Free. Nothing is deleted when a plan
  ends; projects and progress stay.

## 5. Schools and teams

Teachers and course rosters already exist, so a school plan fits:
- The super admin creates a **school licence**: a name, a plan (usually All Access), a number of seats and an end date.
- The licence gets a **join code**. Students enter it on My plan and take a seat; the licence owner (a teacher) sees
  who holds seats and can free one up.
- Billed yearly, invoiced by hand at first (schools pay by bank transfer).

## 6. Coupons and manual grants

- Coupons: percentage or fixed amount, which plans they apply to, monthly/yearly, expiry date, total uses and uses
  per member, first payment only or every payment.
- Manual grant: the super admin gives any member any plan or single feature for any number of days (scholarships,
  partners, refunds), with a reason that goes to the audit log. Revoke works the same way.

## 7. How it will work inside the app (for the build)

- **One source of truth** in Supabase: `features`, `plans`, `plan_features` (with limits), `plan_prices`
  (monthly/yearly), `custom_package_settings`, `subscriptions` + `subscription_features` (a snapshot of what was
  bought, so later price edits never change a member's paid plan), `coupons`, `coupon_redemptions`,
  `access_grants`, `school_licences`, `licence_seats`.
- **Server checks**: a database function `has_feature(user, feature)` and `feature_limit(user, feature, limit)`.
  `task_open_to()`, the sandbox run limit, project creation and the edge functions all call it, so a member can't
  get around the UI. Admins and teachers keep full access as today.
- **Screen checks**: one `useEntitlements()` hook and one `<FeatureGate feature="robot_lab">` wrapper with a clear
  upgrade card (what it unlocks, cheapest plan that has it, button to Pricing). It replaces today's `LabGate` and
  `LearnGate`, and the old free/paid switches in Site settings become plan settings.
- **Honest limit**: the Robot Lab and the Learning Engine run entirely in the browser from public files, so for those
  two the lock is on the screen (and the routes), not on the server. Moving the Learning Engine's practice books
  into a private storage bucket would make that lock server-side too; it can be a follow-up.
- **Existing members**: current Builder and Engineer subscribers are moved to Pro and All Access with the same end
  date. Explorer becomes Free. The old `site_pricing_plans` stays readable until the new Pricing page replaces it.
- **Pages**: Pricing (public), Build your package, Checkout, My plan (upgrade, downgrade at end of term, cancel,
  payment history), and in the admin panel: Plans, Features & prices, Custom packages, Subscribers & revenue,
  Coupons, Grants, School licences.

## 8. Rough money check

With 1,000 active members, a typical EdTech mix (80% Free, 8% single pass, 6% Starter/custom, 4% Pro, 2% All
Access) gives roughly 80 × ৳260 + 60 × ৳480 + 40 × ৳649 + 20 × ৳899 ≈ **৳93,000 a month**, before schools. One
50-seat school licence adds about ৳20,000 a month on its own, which is why the school plan is worth building early.

## 9. Decisions needed from the owner

1. **Currency**: BDT only (as today), or BDT plus USD for members abroad?
2. **Prices**: accept the prices above, or give your own.
3. **Payment provider** (we don't pick this for you):
   - **Keep manual bKash/Nagad** (works today, no fees, admin confirms each payment by hand, no auto-renewal).
   - **SSLCommerz** (cards, bKash, Nagad, bank in one page; needs a trade licence and merchant account; ~2–2.5% fee; has a sandbox for testing).
   - **bKash Payment Gateway / tokenized checkout** (bKash only; merchant account; supports agreements for repeat payments).
   - **Stripe** (cards, auto-renewal; not open to Bangladesh-registered businesses, only useful with a company abroad).
   Until you choose, checkout runs on the existing manual flow.
4. **Trial**: 7-day All Access trial yes/no?
5. **Free plan**: keep the Data Lab Library free to read (labs locked), or lock the whole Learning Engine?
6. **Schools**: build school licences now, or later?
