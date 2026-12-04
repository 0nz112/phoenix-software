-- =====================================================================
-- PHOENIX — 0004 Billing & Finance
--   subscriptions, invoices, payments (append-only), renewals,
--   commission transactions, payouts, expenses, and a hash-chained ledger.
-- =====================================================================

create table public.subscriptions (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique default ('SUB-' || lpad(nextval('public.seq_subscription')::text, 6, '0')),
  project_id       uuid not null unique references public.projects(id) on delete restrict,
  customer_id      uuid not null references public.customers(id) on delete restrict,
  business_id      uuid not null references public.businesses(id) on delete restrict,
  product_id       uuid not null references public.products(id),
  plan_id          uuid references public.product_plans(id),
  promoter_id      uuid references public.promoters(id),
  price            numeric(14, 2) not null check (price >= 0),          -- price per billing period
  setup_fee        numeric(14, 2) not null default 0 check (setup_fee >= 0),
  currency         char(3) not null default 'IQD',
  billing_cycle    billing_cycle not null,
  period_months    integer not null check (period_months > 0),
  start_date       date not null,
  end_date         date not null,
  status           subscription_status not null default 'pending',
  payment_method   payment_method,
  last_payment_at  timestamptz,
  activated_at     timestamptz,
  cancelled_at     timestamptz,
  cancel_reason    text,
  approved_by      uuid references public.users(id),
  created_by       uuid references public.users(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint subscriptions_dates check (end_date >= start_date)
);
create index subscriptions_status_end_idx on public.subscriptions(status, end_date);
create index subscriptions_promoter_idx on public.subscriptions(promoter_id);
create index subscriptions_customer_idx on public.subscriptions(customer_id);
create trigger subscriptions_touch before update on public.subscriptions for each row execute function app.touch_updated_at();

create table public.invoices (
  id               uuid primary key default gen_random_uuid(),
  number           text not null unique default ('INV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.seq_invoice')::text, 6, '0')),
  customer_id      uuid not null references public.customers(id),
  subscription_id  uuid references public.subscriptions(id),
  kind             text not null check (kind in ('initial', 'renewal', 'setup', 'other')),
  period_start     date,
  period_end       date,
  amount           numeric(14, 2) not null check (amount > 0),
  currency         char(3) not null default 'IQD',
  status           invoice_status not null default 'issued',
  due_date         date not null default current_date,
  issued_at        timestamptz not null default now(),
  paid_at          timestamptz,
  payment_id       uuid,
  voided_at        timestamptz,
  void_reason      text,
  created_by       uuid references public.users(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index invoices_subscription_idx on public.invoices(subscription_id, status);
create index invoices_status_idx on public.invoices(status, due_date);
create trigger invoices_touch before update on public.invoices for each row execute function app.touch_updated_at();

-- Append-only. Corrections are negative "reversal" rows pointing at the original.
create table public.payments (
  id               uuid primary key default gen_random_uuid(),
  receipt_number   text not null unique default ('RCPT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.seq_receipt')::text, 6, '0')),
  subscription_id  uuid references public.subscriptions(id),
  customer_id      uuid not null references public.customers(id),
  invoice_id       uuid references public.invoices(id),
  kind             payment_kind not null,
  amount           numeric(14, 2) not null check (amount <> 0),
  currency         char(3) not null default 'IQD',
  method           payment_method not null,
  paid_at          timestamptz not null default now(),
  reference        text,
  notes            text,
  reversal_of      uuid unique references public.payments(id),
  recorded_by      uuid references public.users(id),
  created_at       timestamptz not null default now(),
  constraint payments_reversal_shape check (
    (kind = 'reversal' and reversal_of is not null and amount < 0)
    or (kind <> 'reversal' and reversal_of is null and amount > 0)
  )
);
create index payments_subscription_idx on public.payments(subscription_id, paid_at desc);
create index payments_paid_at_idx on public.payments(paid_at);
create trigger payments_immutable before update or delete on public.payments for each row execute function app.block_mutation();

alter table public.invoices add constraint invoices_payment_fk foreign key (payment_id) references public.payments(id);

create table public.subscription_renewals (
  id                 uuid primary key default gen_random_uuid(),
  subscription_id    uuid not null references public.subscriptions(id) on delete restrict,
  renewal_number     integer not null check (renewal_number > 0),
  previous_end_date  date not null,
  new_start_date     date not null,
  new_end_date       date not null,
  period_months      integer not null check (period_months > 0),
  amount             numeric(14, 2) not null check (amount > 0),
  payment_id         uuid not null unique references public.payments(id),
  invoice_id         uuid references public.invoices(id),
  reversed_at        timestamptz,
  created_by         uuid references public.users(id),
  created_at         timestamptz not null default now(),
  unique (subscription_id, renewal_number),
  constraint renewal_dates check (new_end_date > new_start_date)
);

-- ---------------------------------------------------------------------
-- Commissions. Each row carries a snapshot of the contract rate used, so
-- later contract changes never alter history.
-- ---------------------------------------------------------------------
create table public.promoter_payouts (
  id           uuid primary key default gen_random_uuid(),
  number       text not null unique default ('PAY-' || lpad(nextval('public.seq_payout')::text, 6, '0')),
  promoter_id  uuid not null references public.promoters(id),
  amount       numeric(14, 2) not null check (amount > 0),
  currency     char(3) not null default 'IQD',
  method       payment_method not null,
  reference    text,
  paid_at      timestamptz not null default now(),
  notes        text,
  recorded_by  uuid references public.users(id),
  created_at   timestamptz not null default now()
);
create index promoter_payouts_promoter_idx on public.promoter_payouts(promoter_id, paid_at desc);
create trigger promoter_payouts_immutable before update or delete on public.promoter_payouts for each row execute function app.block_mutation();

create table public.commission_transactions (
  id               uuid primary key default gen_random_uuid(),
  promoter_id      uuid not null references public.promoters(id),
  contract_id      uuid references public.promoter_contracts(id),
  subscription_id  uuid references public.subscriptions(id),
  payment_id       uuid references public.payments(id),
  renewal_id       uuid references public.subscription_renewals(id),
  kind             commission_kind not null,
  base_amount      numeric(14, 2) not null default 0,
  rate_type        commission_value_type,
  rate_value       numeric(14, 2),
  amount           numeric(14, 2) not null check (amount <> 0),
  currency         char(3) not null default 'IQD',
  status           commission_status not null default 'pending',
  earned_on        date not null default current_date,
  approvable_on    date not null default current_date,
  approved_by      uuid references public.users(id),
  approved_at      timestamptz,
  payout_id        uuid references public.promoter_payouts(id),
  reversal_of      uuid unique references public.commission_transactions(id),
  notes            text,
  created_by       uuid references public.users(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint commission_paid_has_payout check ((status = 'paid') = (payout_id is not null))
);
-- The guarantees behind "never pay the same commission twice":
create unique index commission_first_sale_once on public.commission_transactions(subscription_id) where kind = 'first_sale';
create unique index commission_once_per_payment on public.commission_transactions(payment_id) where kind in ('first_sale', 'renewal');
create unique index commission_once_per_renewal on public.commission_transactions(renewal_id) where kind = 'renewal';
create index commission_promoter_idx on public.commission_transactions(promoter_id, earned_on desc);
create index commission_status_idx on public.commission_transactions(status);
create trigger commission_transactions_touch before update on public.commission_transactions for each row execute function app.touch_updated_at();

-- Only workflow columns may change; amounts and snapshots are frozen.
create or replace function app.commission_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    perform app.forbid('commission transactions cannot be deleted');
  end if;
  if (to_jsonb(new) - array['status', 'approved_by', 'approved_at', 'payout_id', 'notes', 'updated_at'])
     is distinct from (to_jsonb(old) - array['status', 'approved_by', 'approved_at', 'payout_id', 'notes', 'updated_at']) then
    perform app.forbid('commission amounts and rate snapshots are immutable');
  end if;
  if old.status in ('paid', 'cancelled') and new.status is distinct from old.status then
    perform app.forbid('a paid or cancelled commission cannot change status');
  end if;
  return new;
end $$;
create trigger commission_transactions_guard before update or delete on public.commission_transactions
  for each row execute function app.commission_guard();

-- ---------------------------------------------------------------------
-- Expenses (append-only, reversals are negative rows)
-- ---------------------------------------------------------------------
create table public.expenses (
  id               uuid primary key default gen_random_uuid(),
  number           text not null unique default ('EXP-' || lpad(nextval('public.seq_expense')::text, 6, '0')),
  category         expense_category not null,
  description      text not null,
  amount           numeric(14, 2) not null check (amount <> 0),
  currency         char(3) not null default 'IQD',
  expense_date     date not null default current_date,
  vendor           text,
  reference        text,
  attachment_path  text,
  reversal_of      uuid unique references public.expenses(id),
  recorded_by      uuid references public.users(id),
  created_at       timestamptz not null default now(),
  constraint expenses_reversal_shape check ((reversal_of is null and amount > 0) or (reversal_of is not null and amount < 0))
);
create index expenses_date_idx on public.expenses(expense_date);
create trigger expenses_immutable before update or delete on public.expenses for each row execute function app.block_mutation();

-- ---------------------------------------------------------------------
-- Financial ledger: one row per financial event, append-only and
-- hash-chained (each row hashes the previous one) so tampering is detectable.
--   cash_effect   → movement of money (cash flow)
--   profit_effect → effect on accounting profit
--   Net profit = Σ profit_effect = collected revenue − accrued commissions − expenses
-- ---------------------------------------------------------------------
create table public.ledger_entries (
  seq             bigint generated always as identity primary key,
  id              uuid not null unique default gen_random_uuid(),
  occurred_at     timestamptz not null default now(),
  entry_type      ledger_entry_type not null,
  cash_effect     numeric(14, 2) not null default 0,
  profit_effect   numeric(14, 2) not null default 0,
  currency        char(3) not null default 'IQD',
  promoter_id     uuid references public.promoters(id),
  customer_id     uuid references public.customers(id),
  product_id      uuid references public.products(id),
  source_table    text not null,
  source_id       uuid not null,
  description     text,
  created_by      uuid references public.users(id),
  created_at      timestamptz not null default now(),
  prev_hash       text,
  hash            text not null,
  unique (source_table, source_id, entry_type)
);
create index ledger_occurred_idx on public.ledger_entries(occurred_at);
create trigger ledger_immutable before update or delete on public.ledger_entries for each row execute function app.block_mutation();

create or replace function app.ledger_append(
  p_type ledger_entry_type, p_cash numeric, p_profit numeric, p_source_table text, p_source_id uuid,
  p_occurred_at timestamptz, p_description text, p_promoter uuid default null, p_customer uuid default null,
  p_product uuid default null, p_currency char(3) default 'IQD'
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_prev text;
  v_id uuid := gen_random_uuid();
  v_hash text;
  v_cash numeric(14, 2) := p_cash;      -- normalise scale so the hash is reproducible
  v_profit numeric(14, 2) := p_profit;
begin
  perform pg_advisory_xact_lock(hashtext('phoenix_ledger'));
  select hash into v_prev from public.ledger_entries order by seq desc limit 1;
  v_hash := encode(digest(concat_ws('|', coalesce(v_prev, 'GENESIS'), v_id, p_type, v_cash, v_profit,
                                     p_source_table, p_source_id, extract(epoch from p_occurred_at), p_currency), 'sha256'), 'hex');
  insert into public.ledger_entries (id, occurred_at, entry_type, cash_effect, profit_effect, currency, promoter_id,
                                     customer_id, product_id, source_table, source_id, description, created_by, prev_hash, hash)
  values (v_id, p_occurred_at, p_type, v_cash, v_profit, p_currency, p_promoter, p_customer, p_product,
          p_source_table, p_source_id, p_description, app.current_user_id(), v_prev, v_hash);
  return v_id;
end $$;

-- Recomputes the chain; returns the first broken seq or null when intact.
create or replace function app.ledger_verify() returns bigint
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  r record;
  v_prev text := null;
begin
  for r in select * from public.ledger_entries order by seq loop
    if r.prev_hash is distinct from v_prev
       or r.hash <> encode(digest(concat_ws('|', coalesce(v_prev, 'GENESIS'), r.id, r.entry_type, r.cash_effect, r.profit_effect,
                                             r.source_table, r.source_id, extract(epoch from r.occurred_at), r.currency), 'sha256'), 'hex') then
      return r.seq;
    end if;
    v_prev := r.hash;
  end loop;
  return null;
end $$;
