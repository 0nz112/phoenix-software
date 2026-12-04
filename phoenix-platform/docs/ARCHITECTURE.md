# PHOENIX — Architecture & Security (Phase 1)

## 1. Overview
One Next.js 16 application (App Router, server components, server actions) backed by one PostgreSQL database.
Deployed as a single Railway service + Railway PostgreSQL + a Railway volume for uploads. No other vendors.

```
Browser ──► Next.js (proxy.ts → layouts/DAL → server actions)
                       │  every query runs in a transaction:
                       │    SET LOCAL ROLE phoenix_app; app.user_id = <session user>
                       ▼
               PostgreSQL ── RLS policies + SECURITY DEFINER business functions + triggers
```

## 2. Three layers of authorization (defence in depth)
| Layer | Where | Purpose |
|---|---|---|
| Proxy | `src/proxy.ts` | Optimistic: no session cookie → redirect to `/login`. |
| DAL | `src/lib/auth/dal.ts`, `AreaLayout` | Server-side role/permission checks before rendering or acting. |
| Database | `db/migrations/0006_rls.sql`, `0007_business_functions.sql` | **The real boundary.** RLS limits every row the app role can see; money, roles and commissions can only be written by functions that re-check permissions. |

Even if a page or action had a bug, a sales rep still cannot read another rep's rows, and nobody can edit a payment.

### Database access levels (`src/lib/db/core.ts`)
* `db.asUser(id, fn)` — default. `SET LOCAL ROLE phoenix_app` + `app.user_id`. RLS enforced.
* `db.asPublic(fn)` — public website (catalogue, lead form). RLS enforced, no user.
* `db.asSystem(fn)` — owner connection; used **only** for sign-in internals (password hashes, sessions) and the scheduler.

`phoenix_app` has no access to `users.password_hash`, `sessions`, or `password_reset_tokens`, and cannot call internal helpers (`ledger_append`, `notify`, `accrue_commission`).

## 3. Roles & permissions
Roles (`app_role` enum): `super_admin`, `admin`, `sales_manager`, `sales_rep`, `customer`.
Fine-grained permissions live in `permissions` / `role_permissions` (data, editable later from the admin panel).
`super_admin` implicitly has all permissions. Only a super admin can create/modify admins. Nobody can change their own role.
Public sign-up does not exist: accounts are created by management (`app.admin_create_user`).

## 4. Authentication
* Argon2id (m=19 MiB, t=2, p=1). Password policy: ≥ 8 chars, a letter and a digit.
* Session = 32 random bytes in an `HttpOnly`, `Secure`, `SameSite=Lax`, `__Host-` cookie; only SHA-256 of it is stored. 30-day sliding expiry; deactivation, role change or password reset kills sessions immediately.
* Lockout after 5 failures (15 min) + 20 failures/15 min per IP + constant time for unknown users.
* Temporary passwords force a change at first sign-in.
* Password-reset tokens: hashed, 1 hour, single use, max 3/hour. E-mail is only sent when `RESEND_API_KEY` is configured — the UI says so honestly otherwise.
* Every attempt is written to `login_events` (users see their own history in `/account`).

## 5. Data model (main tables)
`users`, `sessions`, `login_events`, `password_reset_tokens`, `permissions`, `role_permissions`, `company_settings`,
`promoters`, `promoter_contracts`, `commission_rules`, `customers`, `businesses`, `products`, `product_plans`,
`leads`, `promoter_applications`, `projects`, `project_communications`, `subscriptions`, `invoices`, `payments`,
`subscription_renewals`, `commission_transactions`, `promoter_payouts`, `expenses`, `ledger_entries`,
`support_tickets`, `ticket_messages`, `notifications`, `notification_templates`, `message_outbox`, `files`, `activity_logs`.
View: `subscriptions_overview` (adds `days_left` and `expiring_soon`).

## 6. Money rules
* **Prices are data** (`product_plans`), never in code.
* **Append-only**: `payments`, `expenses`, `promoter_payouts`, `ledger_entries`, `activity_logs` reject UPDATE/DELETE. Corrections are reversal rows (`app.reverse_payment`, `app.reverse_expense`).
* **Ledger**: each financial event writes `cash_effect` and `profit_effect`, hash-chained (`app.ledger_verify()`).
  * Net profit = Σ profit_effect = collected revenue − accrued commissions − expenses.
  * Net cash flow = Σ cash_effect.
  * Recorded revenue (invoices) and receivables (unpaid invoices) are reported separately; unpaid invoices are never counted as collected.
* **Commissions**
  * Contract per promoter, versioned (`promoter_contracts`, no overlaps, immutable except closing). Revisions cannot start in the past.
  * First sale: percent or fixed, on the initial payment. Renewal: percent of each renewal payment, optionally limited to N months.
  * Every commission row stores the contract id + rate snapshot → changing a contract never alters history.
  * Unique indexes guarantee one first-sale commission per subscription and one commission per payment/renewal.
  * Lifecycle: pending → approved (after `hold_days`) → paid (via payout). Reversal of a paid commission creates a negative approved row deducted from the next payout.
* All business functions run in a single DB transaction.

## 7. Scheduler
`src/instrumentation.ts` runs `app.daily_maintenance()` hourly (idempotent): expires subscriptions, reminders 7/3/1/0 days before expiry, overdue alerts, unpaid-commission alerts, session cleanup. Also available as `POST /api/cron/daily` (Bearer `CRON_SECRET`) and `npm run cron:daily`.

## 8. Messaging
In-app notifications are real. WhatsApp / e-mail / Telegram / push have a prepared `message_outbox` and editable `notification_templates`; nothing is marked "sent" unless a provider confirms. WhatsApp click-to-chat links (no API needed) come in Phase 3.

## 9. Tests (`npm test`)
`tests/db/acceptance.test.ts` runs the brief's acceptance criteria against real migrations through the restricted role:
1 admin creates promoter · 2 per-promoter rates · 3 promoter registers project · 4 isolation between promoters · 5 promoter cannot touch commissions/contracts/roles · 6 approval · 7 payment → ledger · 8 first-sale commission per contract · 9 renewal commission exactly once · 10 contract change keeps history · 11 renewal extends end date · 12 alerts · 13 collected vs receivables · 14 net profit · 15 customer isolation · 18 no access without role — plus reversal, payouts, ledger-tamper detection, deactivation.
`tests/auth.test.ts` covers hashing, policy, lockout, IP throttling, identifier modes, hidden hashes, safe redirects.
Items 16–17 (mobile layouts, PWA install) are verified in Phase 7.
