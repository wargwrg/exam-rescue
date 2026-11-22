# Clutch Up! · student tools

One web app, one account, several tools:

- **Exam Rescue** (`#/today`): students add their exams, topics and free time, and the app plans every study session until their last exam, then re-plans as they log progress.
- **Coursework Command** (`#/cc`): assignments, deadlines and milestones, planned automatically before each deadline. When a student also uses Exam Rescue, both plans share the same study hours with no double-booking.
- **Student Balance** (`#/sb`): work shifts and pay, income, expenses, budgets, savings goals, a work–study balance check and a "what if I work more or less?" calculator.
- **Clutch Up! home** (`#/hub`): every tool, the account, billing and bundles.

It runs in two modes:

| Mode | When | What happens |
|---|---|---|
| **Demo mode** | No keys added (default) | Everything is saved in the browser. "Unlock" works without paying. Good for testing and showing people. |
| **Live mode** | Supabase keys added | Real accounts (email link or Google), data synced across phone and laptop, 3-day free trial, then payment. |

---

## 1. Put it online (about 5 minutes, free)

1. Create a new **empty** repository on GitHub (e.g. `exam-rescue`) and upload everything in this folder **except** `node_modules` and `dist`.
2. Go to **vercel.com → Add New → Project**, pick that repository and click **Deploy**. Vercel detects the settings by itself.

That's it: you get a link like `exam-rescue.vercel.app` running in demo mode.

## 2. Turn on real accounts (Supabase, free tier)

1. **supabase.com → New project.**
2. Open **SQL Editor → New query**, paste everything from `supabase/schema.sql`, and click **Run**.
3. Open **Authentication → URL Configuration** and set **Site URL** to your Vercel link.
4. *(Optional)* For Google sign-in, open **Authentication → Providers → Google** and follow the steps there.
5. Copy **Project Settings → API → Project URL** and the **anon public** key. In Vercel → your project → **Settings → Environment Variables**, add:
   - `VITE_SUPABASE_URL` = the Project URL
   - `VITE_SUPABASE_ANON_KEY` = the anon key
6. In Vercel → **Deployments**, click **⋯ → Redeploy**.

## 3. Take payments (Stripe Managed Payments)

Stripe Managed Payments acts as the "merchant of record": Stripe sells to the customer and handles EU VAT for you.

1. In Stripe, create a **Payment Link** for "Exam Rescue season pass" (one-time price, e.g. €14.99) with **Managed Payments** turned on.
   - After payment → **Don't show confirmation page** → redirect to `https://YOUR-APP.vercel.app/#/paid`
2. In Stripe → **Developers → Webhooks → Add endpoint**:
   - URL: `https://YOUR-APP.vercel.app/api/stripe-webhook`
   - Events: `checkout.session.completed` and `checkout.session.async_payment_succeeded`
   - Copy the **Signing secret** (`whsec_…`).
3. Add these in Vercel → Settings → Environment Variables, then redeploy:
   - `VITE_CHECKOUT_URL` = the Payment Link (`https://buy.stripe.com/…`)
   - `VITE_PRICE_LABEL` = e.g. `€14.99`
   - `STRIPE_WEBHOOK_SECRET` = the signing secret
   - `SUPABASE_URL` = same as `VITE_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` = Supabase → Project Settings → API keys → **service_role / secret** key (never share this one)

When a student pays, Stripe tells the app and their account unlocks for 365 days. The app adds the student's account id to the Payment Link automatically, so Stripe knows who paid.

### Access codes (Etsy, schools, giveaways)

In the Supabase SQL Editor, run:

```sql
insert into public.redeem_codes (code, note) values ('ETSY-7Q2K-91', 'Etsy order 123');
```

The student enters the code on the Unlock screen and gets a year of access. Each code works once.

---

## Coursework Command

**Database:** run `supabase/coursework.sql` once (already applied to the live project). It adds:
- `coursework`: one row per student with their assignments, tasks and time logs (JSON), readable and writable only by that student.
- `product_access`: trial and paid dates per product. Students can read their own rows but can never write them. `start_product_trial()` starts a 3-day trial the first time a student opens the tool.

**Payments:** create a second Stripe Payment Link (€14.99, redirect after payment to `https://YOUR-APP.vercel.app/#/cc/paid`) and add it in Vercel as `VITE_CW_CHECKOUT_URL`. The app adds `__coursework` to the student's id in `client_reference_id`, and the same webhook unlocks Coursework Command only (365 days). Exam Rescue links are unchanged. Optional: `VITE_CW_PRICE_LABEL` (defaults to Exam Rescue's price).

**How the plan works** (details at the top of `src/lib/cw/engine.ts`):
- Work is planned to finish the day before each due date. Tasks run in order, and a task starts only after the tasks it depends on are done.
- Each day: assignments whose deadline is at risk (earliest-deadline-first test) get time first; the rest get a fair daily share, capped per assignment, so big projects start early; anything left still gets 30 minutes.
- Priority score: 35% deadline urgency, 35% time pressure, 15% importance, 15% behind schedule. Critical ≥ 65 (or overdue, due within a day, or won't fit), High ≥ 45, Medium ≥ 25.
- Shared time with Exam Rescue (`src/lib/cw/shared.ts`): coursework uses spare time first; if a deadline still won't fit, it can use up to 50% of a day (changeable in Settings), then Exam Rescue re-plans its revision into the remaining hours and shows its usual warning.

## Student Balance

**Database:** `supabase/balance.sql` (already applied). One `balance` row per student (jobs, shifts, payments, expenses, budgets, goals, recurring costs, commitments, settings as JSON), readable and writable only by that student. Manual tracking only: no bank details are stored or requested. `start_product_trial('balance')` starts the 3-day trial.

**How the numbers work** (details at the top of `src/lib/sb/engine.ts`):
- A shift whose end time is earlier than its start ends the next day. Paid hours = length − unpaid break. Gross pay = paid hours × rate (the shift's own rate, or the job's). Everything is labelled gross; the optional take-home estimate uses the student's own deduction %, never built-in tax rules.
- Savings contributions are transfers, not spending, and each belongs to one goal. A recurring bill only becomes spending when marked paid (one expense is recorded and its next date moves on), so it's never counted twice.
- Work–study balance: usable hours = 24 − sleep − personal time per day. Work (overnight shifts split across days), classes, other commitments and planned study are compared with that: Balanced ≤ 85%, Tight ≤ 100%, Overloaded above.
- "Plan study around my shifts" (off by default): Exam Rescue and Coursework Command get a daily study limit of what's left after shifts and classes. Those planners work in hours per day, not clock times, so this limits daily totals; it doesn't place sessions at specific times. Plans re-plan automatically and show a note.

## Prices and bundles

All prices and Payment Links are set in Vercel environment variables (see `src/lib/pricing.ts`); nothing is hard-coded:

| Variable | Default | What |
|---|---|---|
| `VITE_PRICE_SINGLE` | 14.99 | one tool |
| `VITE_PRICE_TWO` | 24.99 | any two tools |
| `VITE_PRICE_ALL` | 34.99 | all three |
| `VITE_PASS_MONTHS` | 12 | pass length shown to students |
| `VITE_SB_CHECKOUT_URL` | – | Student Balance Payment Link (redirect: `#/sb/paid`) |
| `VITE_BUNDLE_ER_CW_URL`, `VITE_BUNDLE_ER_SB_URL`, `VITE_BUNDLE_CW_SB_URL`, `VITE_BUNDLE_ALL_URL` | – | bundle Payment Links (redirect: `#/hub/paid`) |

An offer without a Payment Link shows "Not on sale yet". The webhook reads the offer from the payment reference (`<user id>__bundle-all`, etc.) and unlocks each tool in it for 365 days (`GRANTS` in `api/stripe-webhook.ts`). The hub recommends the cheapest option that covers exactly the tools the student doesn't own yet.

## Running it on your computer (optional)

```bash
npm install
npm run dev      # opens on http://localhost:5173
npm test         # runs the planner and payment tests
```

## Where things are

| Path | What it is |
|---|---|
| `src/lib/engine.ts` | The planner: priority scores, session allocation, warnings. Tested against the Excel version. |
| `src/lib/backend.ts` | Login, saving, trial and unlock rules. |
| `src/screens/` | One file per screen (Today, Plan, Topics, Progress, Settings, Unlock, setup). |
| `supabase/schema.sql` | Database tables and security rules. |
| `api/stripe-webhook.ts` | Unlocks accounts after a Stripe payment. |
| `src/lib/cw/` | Coursework Command: data types, milestone templates, planning engine, shared time with Exam Rescue. |
| `src/cw/` | Coursework Command screens (setup, dashboard, assignments, calendar, settings, unlock). |
| `src/lib/sb/` | Student Balance: data types and all money/time calculations. |
| `src/sb/` | Student Balance screens. |
| `src/lib/pricing.ts` | Prices, bundles and which offer is best for each student. |
| `src/screens/Hub.tsx` | Clutch Up! home: tools, account, billing and bundles. |
| `supabase/coursework.sql` | Coursework and per-product access tables and security rules. |
| `tests/` | Automated tests (engine vs spreadsheet, 300 random schedules, coursework scenarios and 150 random workloads, webhook security). |

## Rules worth knowing

- **Trial:** 3 days from first sign-in (`TRIAL_DAYS` in `src/lib/backend.ts`). After that, only the Unlock and Settings screens open, and the student's data is kept.
- **Priority score:** 40% weakness + 30% importance + 30% exam urgency, plus up to +15 for topics flagged in past papers. High ≥ 70, Medium ≥ 45.
- **Students can't give themselves access:** the database only lets them edit their own plan data. Only the webhook and the code function can change `paid_until`.
