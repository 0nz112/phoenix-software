-- =====================================================================
-- PHOENIX — 0007 Business functions (the only write path for money,
-- commissions, subscriptions, roles). Each function is one transaction,
-- re-checks permissions in the database, and writes the ledger + audit.
-- =====================================================================

create or replace function app.add_months(d date, m integer) returns date
language sql immutable as $$ select (d + make_interval(months => m))::date $$;

create or replace function app.fmt_money(n numeric, cur text default 'IQD') returns text
language sql immutable as $$
  select to_char(round(n), 'FM999G999G999G990') || case when cur = 'IQD' then ' د.ع' else ' ' || cur end
$$;

create or replace function app.cycle_months(c billing_cycle, fallback integer default 1) returns integer
language sql immutable as $$
  select case c when 'monthly' then 1 when 'quarterly' then 3 when 'semiannual' then 6 when 'yearly' then 12 else greatest(fallback, 1) end
$$;

create or replace function app.setting(path text[]) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select (to_jsonb(cs) #> path) from public.company_settings cs where id = 1
$$;

-- Contract in force for a promoter on a given day.
create or replace function app.contract_on(p_promoter uuid, p_day date) returns public.promoter_contracts
language sql stable security definer set search_path = public, pg_temp as $$
  select c.* from public.promoter_contracts c
   where c.promoter_id = p_promoter and c.effective_from <= p_day and (c.effective_to is null or c.effective_to >= p_day)
   order by c.effective_from desc limit 1
$$;

-- =====================================================================
-- Sales: a field rep registers a new project (customer + business + deal)
-- =====================================================================
create or replace function app.rep_create_project(p jsonb) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_me uuid := app.current_user_id();
  v_role app_role := app.user_role();
  v_promoter uuid;
  v_customer uuid;
  v_business uuid;
  v_project uuid;
  v_status project_status := coalesce((p ->> 'status')::project_status, 'lead_new');
  v_product public.products;
  v_plan uuid := nullif(p ->> 'plan_id', '')::uuid;
begin
  if v_role in ('sales_rep', 'sales_manager') then
    v_promoter := v_me;
    if not exists (select 1 from public.promoters where id = v_me and status = 'active') then
      perform app.forbid('your sales account is not active');
    end if;
  elsif app.has_permission('projects.manage') then
    v_promoter := nullif(p ->> 'promoter_id', '')::uuid;
  else
    perform app.forbid();
  end if;

  if v_status not in ('lead_new', 'visited', 'interested', 'awaiting_agreement', 'agreed') then
    perform app.forbid('new projects start in the pre-sale pipeline');
  end if;

  select * into v_product from public.products where id = (p ->> 'product_id')::uuid and deleted_at is null and status = 'active';
  if v_product.id is null then
    raise exception using errcode = '22023', message = 'product not found or inactive';
  end if;
  if v_plan is not null and not exists (select 1 from public.product_plans where id = v_plan and product_id = v_product.id and is_active) then
    raise exception using errcode = '22023', message = 'plan does not belong to product';
  end if;

  v_customer := nullif(p ->> 'customer_id', '')::uuid;
  if v_customer is not null then
    if not app.can_see_customer(v_customer) then perform app.forbid('customer not accessible'); end if;
  else
    insert into public.customers (full_name, phone, whatsapp, governorate, city, address, promoter_id, created_by)
    values (p ->> 'owner_name', p ->> 'phone', nullif(p ->> 'whatsapp', ''), p ->> 'governorate', p ->> 'city',
            p ->> 'address', v_promoter, v_me)
    returning id into v_customer;
  end if;

  insert into public.businesses (customer_id, name, activity_type, governorate, city, address, phone, created_by)
  values (v_customer, p ->> 'project_name', p ->> 'activity_type', p ->> 'governorate', p ->> 'city',
          p ->> 'address', p ->> 'phone', v_me)
  returning id into v_business;

  insert into public.projects (business_id, customer_id, promoter_id, product_id, plan_id, status, agreed_price,
                               billing_cycle, proposed_start_date, proposed_end_date, notes, created_by)
  values (v_business, v_customer, v_promoter, v_product.id, v_plan, v_status,
          nullif(p ->> 'agreed_price', '')::numeric,
          coalesce(nullif(p ->> 'billing_cycle', '')::billing_cycle, 'monthly'),
          nullif(p ->> 'start_date', '')::date, nullif(p ->> 'end_date', '')::date, p ->> 'notes', v_me)
  returning id into v_project;

  perform app.notify_roles(array['super_admin', 'admin']::app_role[], 'project.created', 'مشروع جديد',
                           format('تم تسجيل مشروع "%s" للمنتج %s', p ->> 'project_name', v_product.name),
                           '/admin/projects/' || v_project, 'project.created:' || v_project);
  return v_project;
end $$;

-- =====================================================================
-- Admin approves a deal → pending subscription + initial invoice
-- =====================================================================
create or replace function app.approve_project(p_project uuid, p_start date, p_price numeric default null,
                                               p_cycle billing_cycle default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_pr public.projects;
  v_plan public.product_plans;
  v_cycle billing_cycle;
  v_months integer;
  v_price numeric;
  v_sub uuid;
begin
  perform app.require_permission('subscriptions.manage');
  select * into v_pr from public.projects where id = p_project and deleted_at is null for update;
  if v_pr.id is null then raise exception using errcode = 'P0002', message = 'project not found'; end if;
  if v_pr.status not in ('lead_new', 'visited', 'interested', 'awaiting_agreement', 'agreed') then
    raise exception using errcode = '22023', message = 'project already approved';
  end if;
  select * into v_plan from public.product_plans where id = v_pr.plan_id;

  v_cycle := coalesce(p_cycle, v_pr.billing_cycle);
  v_months := app.cycle_months(v_cycle, coalesce(v_plan.duration_months, 1));
  v_price := coalesce(p_price, v_pr.agreed_price,
                      case when v_cycle = 'yearly' then v_plan.yearly_price else v_plan.monthly_price * v_months end);
  if v_price is null or v_price <= 0 then
    raise exception using errcode = '22023', message = 'a positive subscription price is required';
  end if;

  insert into public.subscriptions (project_id, customer_id, business_id, product_id, plan_id, promoter_id, price,
                                    setup_fee, currency, billing_cycle, period_months, start_date, end_date, status,
                                    approved_by, created_by)
  values (v_pr.id, v_pr.customer_id, v_pr.business_id, v_pr.product_id, v_pr.plan_id, v_pr.promoter_id, v_price,
          coalesce(v_plan.setup_fee, 0), v_pr.currency, v_cycle, v_months, p_start,
          app.add_months(p_start, v_months) - 1, 'pending', app.current_user_id(), app.current_user_id())
  returning id into v_sub;

  insert into public.invoices (customer_id, subscription_id, kind, period_start, period_end, amount, currency, due_date, created_by)
  values (v_pr.customer_id, v_sub, 'initial', p_start, app.add_months(p_start, v_months) - 1, v_price, v_pr.currency,
          p_start, app.current_user_id());
  if coalesce(v_plan.setup_fee, 0) > 0 then
    insert into public.invoices (customer_id, subscription_id, kind, amount, currency, due_date, created_by)
    values (v_pr.customer_id, v_sub, 'setup', v_plan.setup_fee, v_pr.currency, p_start, app.current_user_id());
  end if;

  update public.projects
     set status = 'activation_pending', approved_by = app.current_user_id(), approved_at = now(), agreed_price = v_price
   where id = v_pr.id;

  if v_pr.promoter_id is not null then
    perform app.notify(v_pr.promoter_id, 'project.approved', 'تم اعتماد مشروعك',
                       'تم اعتماد المشروع وإنشاء الاشتراك بانتظار الدفع', '/sales/projects/' || v_pr.id,
                       'project.approved:' || v_pr.id);
  end if;
  return v_sub;
end $$;

-- =====================================================================
-- Commission accrual (internal). Snapshot of the contract in force on the
-- payment date. Unique indexes guarantee at most one commission per
-- payment / renewal / first sale.
-- =====================================================================
create or replace function app.accrue_commission(p_sub public.subscriptions, p_payment public.payments,
                                                 p_kind commission_kind, p_renewal uuid default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_c public.promoter_contracts;
  v_day date := (p_payment.paid_at at time zone 'Asia/Baghdad')::date;
  v_amount numeric;
  v_type commission_value_type;
  v_rate numeric;
  v_id uuid;
begin
  if p_sub.promoter_id is null then return null; end if;
  v_c := app.contract_on(p_sub.promoter_id, v_day);
  if v_c.id is null then
    perform app.notify_roles(array['super_admin', 'admin']::app_role[], 'commission.no_contract', 'لا يوجد عقد عمولة',
                             'تم تسجيل دفعة لمروج بدون عقد ساري، لم تُحتسب عمولة', '/admin/promoters/' || p_sub.promoter_id,
                             'nocontract:' || p_payment.id);
    return null;
  end if;

  if p_kind = 'first_sale' then
    v_type := v_c.first_sale_type;
    v_rate := v_c.first_sale_value;
    v_amount := case when v_type = 'percent' then round(p_payment.amount * v_rate / 100, 2) else v_rate end;
  else
    v_type := 'percent';
    v_rate := v_c.renewal_percent;
    if v_c.renewal_eligible_months is not null
       and v_day >= app.add_months(coalesce((p_sub.activated_at at time zone 'Asia/Baghdad')::date, p_sub.start_date), v_c.renewal_eligible_months) then
      return null; -- outside the contract's renewal-commission window
    end if;
    v_amount := round(p_payment.amount * v_rate / 100, 2);
  end if;

  if v_amount is null or v_amount <= 0 then return null; end if;

  insert into public.commission_transactions (promoter_id, contract_id, subscription_id, payment_id, renewal_id, kind,
                                              base_amount, rate_type, rate_value, amount, currency, status, earned_on,
                                              approvable_on, created_by)
  values (p_sub.promoter_id, v_c.id, p_sub.id, p_payment.id, p_renewal, p_kind, p_payment.amount, v_type, v_rate,
          v_amount, p_payment.currency, 'pending', v_day, v_day + v_c.hold_days, app.current_user_id())
  returning id into v_id;

  perform app.ledger_append('commission_accrued', 0, -v_amount, 'commission_transactions', v_id, p_payment.paid_at,
                            case p_kind when 'first_sale' then 'عمولة اشتراك أول' else 'عمولة تجديد' end,
                            p_sub.promoter_id, p_sub.customer_id, p_sub.product_id, p_payment.currency);
  perform app.notify(p_sub.promoter_id, 'commission.added', 'تمت إضافة عمولة جديدة',
                     format('عمولة %s بقيمة %s', case p_kind when 'first_sale' then 'اشتراك أول' else 'تجديد' end, app.fmt_money(v_amount, p_payment.currency)),
                     '/sales/earnings', 'commission:' || v_id);
  return v_id;
end $$;

-- =====================================================================
-- Record a payment for an invoice (full payment). Activates or renews.
-- =====================================================================
create or replace function app.record_payment(p_invoice uuid, p_method payment_method, p_paid_at timestamptz default now(),
                                              p_reference text default null, p_notes text default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_inv public.invoices;
  v_sub public.subscriptions;
  v_pay public.payments;
  v_kind payment_kind;
  v_renewal uuid;
  v_n integer;
begin
  perform app.require_permission('payments.record');
  select * into v_inv from public.invoices where id = p_invoice for update;
  if v_inv.id is null then raise exception using errcode = 'P0002', message = 'invoice not found'; end if;
  if v_inv.status <> 'issued' then raise exception using errcode = '22023', message = 'invoice is not open for payment'; end if;
  if p_paid_at > now() + interval '1 day' then raise exception using errcode = '22023', message = 'payment date cannot be in the future'; end if;

  v_kind := case v_inv.kind when 'initial' then 'initial' when 'renewal' then 'renewal' when 'setup' then 'setup_fee' else 'other' end;
  if v_inv.subscription_id is not null then
    select * into v_sub from public.subscriptions where id = v_inv.subscription_id for update;
  end if;

  insert into public.payments (subscription_id, customer_id, invoice_id, kind, amount, currency, method, paid_at, reference, notes, recorded_by)
  values (v_inv.subscription_id, v_inv.customer_id, v_inv.id, v_kind, v_inv.amount, v_inv.currency, p_method, p_paid_at,
          p_reference, p_notes, app.current_user_id())
  returning * into v_pay;

  update public.invoices set status = 'paid', paid_at = p_paid_at, payment_id = v_pay.id where id = v_inv.id;

  perform app.ledger_append('payment_received', v_pay.amount, v_pay.amount, 'payments', v_pay.id, p_paid_at,
                            'دفعة ' || v_pay.receipt_number, v_sub.promoter_id, v_inv.customer_id, v_sub.product_id, v_pay.currency);

  if v_kind = 'initial' then
    update public.subscriptions
       set status = 'active', activated_at = coalesce(activated_at, now()), last_payment_at = p_paid_at, payment_method = p_method
     where id = v_sub.id
    returning * into v_sub;
    update public.projects set status = 'active' where id = v_sub.project_id;
    perform app.accrue_commission(v_sub, v_pay, 'first_sale');
    perform app.notify(v_sub.promoter_id, 'subscription.activated', 'تم تفعيل الاشتراك',
                       'تم استلام الدفعة الأولى وتفعيل اشتراك عميلك', '/sales/projects/' || v_sub.project_id,
                       'sub.activated:' || v_sub.id);
  elsif v_kind = 'renewal' then
    select coalesce(max(renewal_number), 0) + 1 into v_n from public.subscription_renewals where subscription_id = v_sub.id;
    insert into public.subscription_renewals (subscription_id, renewal_number, previous_end_date, new_start_date,
                                              new_end_date, period_months, amount, payment_id, invoice_id, created_by)
    values (v_sub.id, v_n, v_sub.end_date, v_inv.period_start, v_inv.period_end,
            greatest(1, (extract(year from age(v_inv.period_end + 1, v_inv.period_start)) * 12
                         + extract(month from age(v_inv.period_end + 1, v_inv.period_start)))::int),
            v_inv.amount, v_pay.id, v_inv.id, app.current_user_id())
    returning id into v_renewal;
    update public.subscriptions
       set end_date = v_inv.period_end, status = 'active', last_payment_at = p_paid_at, payment_method = p_method
     where id = v_sub.id
    returning * into v_sub;
    update public.projects set status = 'active' where id = v_sub.project_id;
    perform app.accrue_commission(v_sub, v_pay, 'renewal', v_renewal);
    perform app.notify(v_sub.promoter_id, 'subscription.renewed', 'تم تجديد اشتراك عميلك',
                       'تم تجديد الاشتراك حتى ' || v_inv.period_end, '/sales/projects/' || v_sub.project_id,
                       'sub.renewed:' || v_renewal);
  end if;

  perform app.notify_roles(array['super_admin', 'admin']::app_role[], 'payment.received', 'عملية دفع جديدة',
                           format('تم تسجيل الدفعة %s بقيمة %s', v_pay.receipt_number, app.fmt_money(v_pay.amount, v_pay.currency)),
                           '/admin/finance/payments/' || v_pay.id, 'payment:' || v_pay.id);
  return v_pay.id;
end $$;

-- Issue the next renewal invoice for a subscription.
create or replace function app.create_renewal_invoice(p_sub uuid, p_periods integer default 1, p_price numeric default null)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_sub public.subscriptions;
  v_start date;
  v_end date;
  v_grace integer := coalesce((app.setting(array['subscription_settings', 'grace_days']))::text::int, 3);
  v_id uuid;
begin
  perform app.require_permission('subscriptions.manage');
  if p_periods < 1 or p_periods > 36 then raise exception using errcode = '22023', message = 'invalid number of periods'; end if;
  select * into v_sub from public.subscriptions where id = p_sub for update;
  if v_sub.id is null then raise exception using errcode = 'P0002', message = 'subscription not found'; end if;
  if v_sub.status in ('pending', 'cancelled') then
    raise exception using errcode = '22023', message = 'only active, suspended or expired subscriptions can be renewed';
  end if;
  if exists (select 1 from public.invoices where subscription_id = p_sub and kind = 'renewal' and status = 'issued') then
    raise exception using errcode = '22023', message = 'an open renewal invoice already exists';
  end if;
  -- Continue from the current end date, unless the lapse exceeded the grace period (then start today).
  v_start := case when v_sub.end_date >= current_date - v_grace then v_sub.end_date + 1 else current_date end;
  v_end := app.add_months(v_start, v_sub.period_months * p_periods) - 1;
  insert into public.invoices (customer_id, subscription_id, kind, period_start, period_end, amount, currency, due_date, created_by)
  values (v_sub.customer_id, v_sub.id, 'renewal', v_start, v_end, coalesce(p_price, v_sub.price * p_periods), v_sub.currency,
          least(v_start, v_sub.end_date + 1), app.current_user_id())
  returning id into v_id;
  return v_id;
end $$;

-- Convenience: renew and pay in one atomic step.
create or replace function app.renew_subscription(p_sub uuid, p_method payment_method, p_paid_at timestamptz default now(),
                                                  p_reference text default null, p_periods integer default 1) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return app.record_payment(app.create_renewal_invoice(p_sub, p_periods), p_method, p_paid_at, p_reference);
end $$;

-- =====================================================================
-- Reverse a payment (documented correction, never an edit)
-- =====================================================================
create or replace function app.reverse_payment(p_payment uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_pay public.payments;
  v_rev public.payments;
  v_sub public.subscriptions;
  v_ren public.subscription_renewals;
  c record;
  v_new uuid;
begin
  perform app.require_permission('payments.reverse');
  if coalesce(length(trim(p_reason)), 0) < 3 then raise exception using errcode = '22023', message = 'a reason is required'; end if;
  select * into v_pay from public.payments where id = p_payment for update;
  if v_pay.id is null then raise exception using errcode = 'P0002', message = 'payment not found'; end if;
  if v_pay.kind = 'reversal' or exists (select 1 from public.payments where reversal_of = v_pay.id) then
    raise exception using errcode = '22023', message = 'payment already reversed';
  end if;
  if v_pay.subscription_id is not null then
    select * into v_sub from public.subscriptions where id = v_pay.subscription_id for update;
  end if;

  insert into public.payments (subscription_id, customer_id, invoice_id, kind, amount, currency, method, paid_at, reference,
                               notes, reversal_of, recorded_by)
  values (v_pay.subscription_id, v_pay.customer_id, v_pay.invoice_id, 'reversal', -v_pay.amount, v_pay.currency,
          v_pay.method, now(), v_pay.receipt_number, p_reason, v_pay.id, app.current_user_id())
  returning * into v_rev;
  perform app.ledger_append('payment_reversed', v_rev.amount, v_rev.amount, 'payments', v_rev.id, v_rev.paid_at,
                            'عكس الدفعة ' || v_pay.receipt_number || ': ' || p_reason, v_sub.promoter_id, v_pay.customer_id,
                            v_sub.product_id, v_pay.currency);

  if v_pay.invoice_id is not null then
    update public.invoices set status = 'issued', paid_at = null, payment_id = null where id = v_pay.invoice_id;
  end if;

  -- Commissions earned from this payment
  for c in select * from public.commission_transactions
            where payment_id = v_pay.id and kind in ('first_sale', 'renewal') and status <> 'cancelled' for update loop
    if c.status = 'paid' then
      insert into public.commission_transactions (promoter_id, contract_id, subscription_id, payment_id, kind, base_amount,
                                                  rate_type, rate_value, amount, currency, status, earned_on, approvable_on,
                                                  reversal_of, notes, created_by)
      values (c.promoter_id, c.contract_id, c.subscription_id, v_rev.id, 'reversal', c.base_amount, c.rate_type, c.rate_value,
              -c.amount, c.currency, 'approved', current_date, current_date, c.id, p_reason, app.current_user_id())
      returning id into v_new;
      perform app.ledger_append('commission_reversed', 0, c.amount, 'commission_transactions', v_new, now(),
                                'خصم عمولة مدفوعة بسبب عكس دفعة', c.promoter_id, v_pay.customer_id, v_sub.product_id, c.currency);
    else
      update public.commission_transactions set status = 'cancelled', notes = p_reason where id = c.id;
      perform app.ledger_append('commission_reversed', 0, c.amount, 'commission_transactions', c.id, now(),
                                'إلغاء عمولة بسبب عكس دفعة', c.promoter_id, v_pay.customer_id, v_sub.product_id, c.currency);
    end if;
  end loop;

  if v_pay.kind = 'initial' then
    update public.subscriptions set status = 'pending' where id = v_sub.id;
    update public.projects set status = 'activation_pending' where id = v_sub.project_id;
  elsif v_pay.kind = 'renewal' then
    select * into v_ren from public.subscription_renewals where payment_id = v_pay.id for update;
    update public.subscription_renewals set reversed_at = now() where id = v_ren.id;
    if v_sub.end_date = v_ren.new_end_date then
      update public.subscriptions
         set end_date = v_ren.previous_end_date,
             status = case when v_ren.previous_end_date < current_date then 'expired'::subscription_status else status end
       where id = v_sub.id;
    end if;
  end if;
  return v_rev.id;
end $$;

-- =====================================================================
-- Commission approval & promoter payouts
-- =====================================================================
create or replace function app.approve_commissions(p_ids uuid[]) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_count integer;
  r record;
begin
  perform app.require_permission('commissions.approve');
  with upd as (
    update public.commission_transactions
       set status = 'approved', approved_by = app.current_user_id(), approved_at = now()
     where id = any(p_ids) and status = 'pending' and approvable_on <= current_date
    returning promoter_id, amount
  )
  select count(*) into v_count from upd;
  for r in select distinct promoter_id from public.commission_transactions where id = any(p_ids) and status = 'approved' loop
    perform app.notify(r.promoter_id, 'commission.approved', 'تم اعتماد مستحقاتك', 'تم اعتماد عمولات جديدة وهي جاهزة للصرف',
                       '/sales/earnings', 'commission.approved:' || r.promoter_id || ':' || current_date);
  end loop;
  return v_count;
end $$;

create or replace function app.record_payout(p_promoter uuid, p_ids uuid[], p_method payment_method,
                                             p_reference text default null, p_paid_at timestamptz default now(),
                                             p_notes text default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_total numeric;
  v_count integer;
  v_payout public.promoter_payouts;
begin
  perform app.require_permission('payouts.record');
  perform 1 from public.commission_transactions where id = any(p_ids) for update;
  select count(*), coalesce(sum(amount), 0) into v_count, v_total
    from public.commission_transactions
   where id = any(p_ids) and promoter_id = p_promoter and status = 'approved' and payout_id is null;
  if v_count <> coalesce(array_length(p_ids, 1), 0) then
    raise exception using errcode = '22023', message = 'all commissions must be approved, unpaid and belong to this promoter';
  end if;
  if v_total <= 0 then raise exception using errcode = '22023', message = 'payout total must be positive'; end if;

  insert into public.promoter_payouts (promoter_id, amount, method, reference, paid_at, notes, recorded_by)
  values (p_promoter, v_total, p_method, p_reference, p_paid_at, p_notes, app.current_user_id())
  returning * into v_payout;
  update public.commission_transactions set status = 'paid', payout_id = v_payout.id where id = any(p_ids);
  perform app.ledger_append('payout_made', -v_total, 0, 'promoter_payouts', v_payout.id, p_paid_at,
                            'صرف مستحقات ' || v_payout.number, p_promoter);
  perform app.notify(p_promoter, 'payout.recorded', 'تم تسجيل دفعة لك', format('تم صرف %s (%s)', app.fmt_money(v_total), v_payout.number),
                     '/sales/earnings', 'payout:' || v_payout.id);
  return v_payout.id;
end $$;

-- New contract version (never rewrites history).
create or replace function app.set_promoter_contract(p_promoter uuid, p_first_type commission_value_type, p_first_value numeric,
                                                     p_renewal_percent numeric, p_renewal_months integer default null,
                                                     p_hold_days integer default 0, p_effective_from date default current_date,
                                                     p_terms text default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_open public.promoter_contracts;
  v_id uuid;
begin
  perform app.require_permission('promoters.manage_contracts');
  if not exists (select 1 from public.promoters where id = p_promoter) then
    raise exception using errcode = 'P0002', message = 'promoter not found';
  end if;
  select * into v_open from public.promoter_contracts where promoter_id = p_promoter and effective_to is null for update;
  if v_open.id is not null then
    if p_effective_from < current_date then
      raise exception using errcode = '22023', message = 'a contract revision cannot start in the past';
    end if;
    if p_effective_from <= v_open.effective_from then
      raise exception using errcode = '22023', message = 'new contract must start after the current one';
    end if;
    update public.promoter_contracts set effective_to = p_effective_from - 1 where id = v_open.id;
  end if;
  insert into public.promoter_contracts (promoter_id, first_sale_type, first_sale_value, renewal_percent,
                                         renewal_eligible_months, hold_days, terms, effective_from, created_by)
  values (p_promoter, p_first_type, p_first_value, p_renewal_percent, p_renewal_months, coalesce(p_hold_days, 0), p_terms,
          p_effective_from, app.current_user_id())
  returning id into v_id;
  return v_id;
end $$;

-- =====================================================================
-- Expenses
-- =====================================================================
create or replace function app.record_expense(p_category expense_category, p_description text, p_amount numeric,
                                              p_date date default current_date, p_vendor text default null,
                                              p_reference text default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e public.expenses;
begin
  perform app.require_permission('expenses.manage');
  if p_amount is null or p_amount <= 0 then raise exception using errcode = '22023', message = 'amount must be positive'; end if;
  insert into public.expenses (category, description, amount, expense_date, vendor, reference, recorded_by)
  values (p_category, p_description, p_amount, p_date, p_vendor, p_reference, app.current_user_id())
  returning * into v_e;
  perform app.ledger_append('expense_recorded', -p_amount, -p_amount, 'expenses', v_e.id,
                            (p_date::timestamp at time zone 'Asia/Baghdad'), p_description);
  return v_e.id;
end $$;

create or replace function app.reverse_expense(p_expense uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_e public.expenses;
  v_id uuid;
begin
  perform app.require_permission('expenses.manage');
  select * into v_e from public.expenses where id = p_expense for update;
  if v_e.id is null or v_e.reversal_of is not null then raise exception using errcode = '22023', message = 'invalid expense'; end if;
  insert into public.expenses (category, description, amount, expense_date, reference, reversal_of, recorded_by)
  values (v_e.category, 'عكس: ' || p_reason, -v_e.amount, current_date, v_e.number, v_e.id, app.current_user_id())
  returning id into v_id;
  perform app.ledger_append('expense_reversed', v_e.amount, v_e.amount, 'expenses', v_id, now(), 'عكس مصروف ' || v_e.number);
  return v_id;
end $$;

-- =====================================================================
-- User administration (password hashes are computed by the server with Argon2id)
-- =====================================================================
create or replace function app.assert_can_manage_role(p_role app_role) returns void
language plpgsql stable as $$
begin
  perform app.require_permission('users.manage');
  if p_role in ('super_admin', 'admin') and not app.is_super_admin() then
    perform app.forbid('only a super admin can manage admin accounts');
  end if;
end $$;

create or replace function app.admin_create_user(p jsonb) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_role app_role := (p ->> 'role')::app_role;
  v_id uuid;
  v_customer uuid := nullif(p ->> 'customer_id', '')::uuid;
  v_contract jsonb := p -> 'contract';
begin
  perform app.assert_can_manage_role(v_role);
  if coalesce(p ->> 'password_hash', '') not like '$argon2id$%' then
    raise exception using errcode = '22023', message = 'password must be hashed with argon2id';
  end if;
  insert into public.users (email, username, password_hash, full_name, phone, whatsapp, role, must_change_password, created_by)
  values (nullif(p ->> 'email', ''), nullif(p ->> 'username', ''), p ->> 'password_hash', p ->> 'full_name',
          nullif(p ->> 'phone', ''), nullif(p ->> 'whatsapp', ''), v_role,
          coalesce((p ->> 'must_change_password')::boolean, true), app.current_user_id())
  returning id into v_id;

  if v_role in ('sales_rep', 'sales_manager') then
    insert into public.promoters (id, manager_id, governorate, city, hire_date)
    values (v_id, nullif(p ->> 'manager_id', '')::uuid, p ->> 'governorate', p ->> 'city',
            coalesce(nullif(p ->> 'hire_date', '')::date, current_date));
    if v_contract is not null then
      perform app.set_promoter_contract(v_id, (v_contract ->> 'first_sale_type')::commission_value_type,
                                        (v_contract ->> 'first_sale_value')::numeric, (v_contract ->> 'renewal_percent')::numeric,
                                        nullif(v_contract ->> 'renewal_eligible_months', '')::int,
                                        coalesce(nullif(v_contract ->> 'hold_days', '')::int, 0),
                                        coalesce(nullif(v_contract ->> 'effective_from', '')::date, current_date),
                                        v_contract ->> 'terms');
    end if;
  elsif v_role = 'customer' then
    if v_customer is not null then
      update public.customers set user_id = v_id where id = v_customer and user_id is null;
      if not found then raise exception using errcode = '22023', message = 'customer not found or already linked'; end if;
    else
      insert into public.customers (user_id, full_name, phone, whatsapp, email, created_by)
      values (v_id, p ->> 'full_name', coalesce(nullif(p ->> 'phone', ''), '-'), nullif(p ->> 'whatsapp', ''),
              nullif(p ->> 'email', ''), app.current_user_id());
    end if;
  end if;
  return v_id;
end $$;

create or replace function app.admin_update_user(p_user uuid, p jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_target public.users;
  v_new_role app_role;
begin
  select * into v_target from public.users where id = p_user for update;
  if v_target.id is null then raise exception using errcode = 'P0002', message = 'user not found'; end if;
  perform app.assert_can_manage_role(v_target.role);
  v_new_role := coalesce((p ->> 'role')::app_role, v_target.role);
  perform app.assert_can_manage_role(v_new_role);
  if p_user = app.current_user_id() and v_new_role <> v_target.role then
    perform app.forbid('you cannot change your own role');
  end if;
  update public.users set
    full_name = coalesce(nullif(p ->> 'full_name', ''), full_name),
    email     = case when p ? 'email' then nullif(p ->> 'email', '')::citext else email end,
    username  = case when p ? 'username' then nullif(p ->> 'username', '')::citext else username end,
    phone     = case when p ? 'phone' then nullif(p ->> 'phone', '') else phone end,
    whatsapp  = case when p ? 'whatsapp' then nullif(p ->> 'whatsapp', '') else whatsapp end,
    role      = v_new_role
  where id = p_user;
  if p ? 'manager_id' then
    update public.promoters set manager_id = nullif(p ->> 'manager_id', '')::uuid where id = p_user;
  end if;
  if v_new_role <> v_target.role then
    delete from public.sessions where user_id = p_user;
  end if;
end $$;

create or replace function app.admin_set_user_active(p_user uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_role app_role;
begin
  select role into v_role from public.users where id = p_user;
  if v_role is null then raise exception using errcode = 'P0002', message = 'user not found'; end if;
  perform app.assert_can_manage_role(v_role);
  if p_user = app.current_user_id() then perform app.forbid('you cannot deactivate yourself'); end if;
  update public.users set is_active = p_active where id = p_user;
  if not p_active then delete from public.sessions where user_id = p_user; end if;
end $$;

create or replace function app.admin_set_password(p_user uuid, p_hash text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_role app_role;
begin
  select role into v_role from public.users where id = p_user;
  if v_role is null then raise exception using errcode = 'P0002', message = 'user not found'; end if;
  perform app.assert_can_manage_role(v_role);
  if p_hash not like '$argon2id$%' then raise exception using errcode = '22023', message = 'password must be hashed with argon2id'; end if;
  update public.users set password_hash = p_hash, must_change_password = true, password_changed_at = now(),
                          failed_login_count = 0, locked_until = null
   where id = p_user;
  delete from public.sessions where user_id = p_user;
end $$;

-- =====================================================================
-- Public website submissions (no login). Basic anti-spam rate limit.
-- =====================================================================
create or replace function app.submit_lead(p jsonb) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  if length(coalesce(trim(p ->> 'full_name'), '')) < 2 or coalesce(p ->> 'phone', '') !~ '^\+?[0-9 ]{7,20}$' then
    raise exception using errcode = '22023', message = 'name and a valid phone are required';
  end if;
  if (select count(*) from public.leads where phone = p ->> 'phone' and created_at > now() - interval '1 hour') >= 3 then
    raise exception using errcode = '54000', message = 'too many requests, please try later';
  end if;
  insert into public.leads (full_name, phone, business_name, activity_type, governorate, city, requested_service, product_id,
                            description, budget, source, meta)
  values (left(p ->> 'full_name', 120), p ->> 'phone', left(p ->> 'business_name', 160), left(p ->> 'activity_type', 120),
          left(p ->> 'governorate', 60), left(p ->> 'city', 80), left(p ->> 'requested_service', 160),
          nullif(p ->> 'product_id', '')::uuid, left(p ->> 'description', 4000), left(p ->> 'budget', 120),
          coalesce(nullif(p ->> 'source', '')::lead_source, 'website'), coalesce(p -> 'meta', '{}'::jsonb))
  returning id into v_id;
  perform app.notify_roles(array['super_admin', 'admin', 'sales_manager']::app_role[], 'lead.created', 'طلب جديد من الموقع',
                           format('%s — %s', p ->> 'full_name', coalesce(p ->> 'requested_service', p ->> 'business_name', '')),
                           '/admin/leads/' || v_id, 'lead:' || v_id);
  return v_id;
end $$;

create or replace function app.submit_promoter_application(p jsonb) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  if length(coalesce(trim(p ->> 'full_name'), '')) < 3 or coalesce(p ->> 'phone', '') !~ '^\+?[0-9 ]{7,20}$'
     or coalesce(trim(p ->> 'governorate'), '') = '' then
    raise exception using errcode = '22023', message = 'name, phone and governorate are required';
  end if;
  if exists (select 1 from public.promoter_applications where phone = p ->> 'phone' and created_at > now() - interval '1 day') then
    raise exception using errcode = '54000', message = 'an application with this phone was already received today';
  end if;
  insert into public.promoter_applications (full_name, phone, whatsapp, governorate, area, age, experience,
                                            has_sales_experience, has_transport, availability, motivation, cv_path)
  values (left(p ->> 'full_name', 120), p ->> 'phone', nullif(p ->> 'whatsapp', ''), left(p ->> 'governorate', 60),
          left(p ->> 'area', 120), nullif(p ->> 'age', '')::int, left(p ->> 'experience', 4000),
          coalesce((p ->> 'has_sales_experience')::boolean, false), coalesce((p ->> 'has_transport')::boolean, false),
          left(p ->> 'availability', 200), left(p ->> 'motivation', 4000), nullif(p ->> 'cv_path', ''))
  returning id into v_id;
  perform app.notify_roles(array['super_admin', 'admin', 'sales_manager']::app_role[], 'application.created', 'طلب مروج جديد',
                           p ->> 'full_name' || ' — ' || (p ->> 'governorate'), '/admin/applications/' || v_id, 'application:' || v_id);
  return v_id;
end $$;

-- =====================================================================
-- Daily maintenance: expiry, renewal reminders (7/3/1/0 days), overdue.
-- Idempotent (dedupe keys) — safe to run many times a day.
-- =====================================================================
create or replace function app.daily_maintenance() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_today date := (now() at time zone 'Asia/Baghdad')::date;
  v_days int[] := coalesce((select array_agg(x::int) from jsonb_array_elements_text(app.setting(array['subscription_settings', 'reminder_days'])) x), array[7, 3, 1, 0]);
  v_grace int := coalesce((app.setting(array['subscription_settings', 'grace_days']))::text::int, 3);
  v_expired int := 0;
  v_reminders int := 0;
  v_overdue int := 0;
  s record;
begin
  if not (app.user_id_is_system() or app.is_admin()) then perform app.forbid(); end if;

  for s in
    select sub.*, b.name as business_name from public.subscriptions sub join public.businesses b on b.id = sub.business_id
     where sub.status = 'active' and sub.end_date < v_today for update of sub
  loop
    update public.subscriptions set status = 'expired' where id = s.id;
    update public.projects set status = 'expired' where id = s.project_id and status = 'active';
    perform app.notify_roles(array['super_admin', 'admin']::app_role[], 'subscription.expired', 'اشتراك انتهى',
                             s.business_name || ' — انتهى في ' || s.end_date, '/admin/subscriptions/' || s.id,
                             'sub.expired:' || s.id || ':' || s.end_date);
    perform app.notify(s.promoter_id, 'subscription.expired', 'انتهى اشتراك أحد عملائك', s.business_name,
                       '/sales/projects/' || s.project_id, 'sub.expired:' || s.id || ':' || s.end_date);
    v_expired := v_expired + 1;
  end loop;

  for s in
    select sub.*, b.name as business_name, (sub.end_date - v_today) as days_left
      from public.subscriptions sub join public.businesses b on b.id = sub.business_id
     where sub.status = 'active' and (sub.end_date - v_today) = any(v_days)
  loop
    perform app.notify_roles(array['super_admin', 'admin']::app_role[], 'subscription.expiring', 'اشتراك سينتهي قريباً',
                             format('%s — متبقٍ %s يوم (ينتهي %s)', s.business_name, s.days_left, s.end_date),
                             '/admin/subscriptions/' || s.id, 'sub.expiring:' || s.id || ':' || s.end_date || ':' || s.days_left);
    perform app.notify(s.promoter_id, 'subscription.expiring', 'اشتراك عميلك سينتهي قريباً',
                       format('%s — متبقٍ %s يوم', s.business_name, s.days_left), '/sales/projects/' || s.project_id,
                       'sub.expiring:' || s.id || ':' || s.end_date || ':' || s.days_left);
    v_reminders := v_reminders + 1;
  end loop;

  for s in
    select sub.*, b.name as business_name from public.subscriptions sub join public.businesses b on b.id = sub.business_id
     where sub.status = 'expired' and sub.end_date < v_today - v_grace and sub.end_date >= v_today - 60
  loop
    perform app.notify_roles(array['super_admin', 'admin']::app_role[], 'subscription.overdue', 'تأخر تجديد اشتراك',
                             format('%s — متأخر منذ %s يوم', s.business_name, v_today - s.end_date),
                             '/admin/subscriptions/' || s.id, 'sub.overdue:' || s.id || ':' || s.end_date || ':' || ((v_today - s.end_date) / 7));
    v_overdue := v_overdue + 1;
  end loop;

  if exists (select 1 from public.commission_transactions where status = 'approved' and approved_at < now() - interval '14 days') then
    perform app.notify_roles(array['super_admin', 'admin']::app_role[], 'commission.unpaid', 'مستحقات غير مدفوعة',
                             'توجد عمولات معتمدة لم تُصرف منذ أكثر من أسبوعين', '/admin/finance/commissions',
                             'commission.unpaid:' || to_char(v_today, 'IYYY-IW'));
  end if;

  delete from public.sessions where expires_at < now();
  delete from public.password_reset_tokens where expires_at < now() - interval '1 day';

  return jsonb_build_object('expired', v_expired, 'reminders', v_reminders, 'overdue', v_overdue, 'ran_at', now());
end $$;

-- =====================================================================
-- Read models
-- =====================================================================
create or replace view public.subscriptions_overview with (security_invoker = true) as
select s.*,
       (s.end_date - current_date) as days_left,
       case
         when s.status = 'active' and s.end_date < current_date then 'expired'
         when s.status = 'active' and (s.end_date - current_date) <= coalesce((app.setting(array['subscription_settings', 'expiring_soon_days']))::text::int, 7)
           then 'expiring_soon'
         else s.status::text
       end as display_status
  from public.subscriptions s;
grant select on public.subscriptions_overview to phoenix_app;

-- Company-level financial summary for a date range (Baghdad calendar days).
create or replace function app.financial_summary(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_from timestamptz := p_from::timestamp at time zone 'Asia/Baghdad';
  v_to timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Baghdad';
  r jsonb;
begin
  perform app.require_permission('finance.view');
  select jsonb_build_object(
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    -- revenue actually collected (net of reversals)
    'collected_revenue', coalesce(sum(cash_effect) filter (where entry_type in ('payment_received', 'payment_reversed')), 0),
    -- commissions earned in the period (net of reversals) — a cost even if not yet paid
    'commissions_accrued', -coalesce(sum(profit_effect) filter (where entry_type in ('commission_accrued', 'commission_reversed')), 0),
    'commissions_paid', -coalesce(sum(cash_effect) filter (where entry_type = 'payout_made'), 0),
    'expenses', -coalesce(sum(profit_effect) filter (where entry_type in ('expense_recorded', 'expense_reversed')), 0),
    'net_profit', coalesce(sum(profit_effect), 0),
    'net_cash_flow', coalesce(sum(cash_effect), 0)
  ) into r
  from public.ledger_entries where occurred_at >= v_from and occurred_at < v_to;

  r := r || jsonb_build_object(
    'recorded_revenue', (select coalesce(sum(amount), 0) from public.invoices where status <> 'void' and issued_at >= v_from and issued_at < v_to),
    'receivables', (select coalesce(sum(amount), 0) from public.invoices where status = 'issued'),
    'commissions_payable', (select coalesce(sum(amount), 0) from public.commission_transactions where status in ('pending', 'approved')),
    'ledger_intact', app.ledger_verify() is null
  );
  return r;
end $$;

-- Earnings overview for one promoter (the promoter themself, their manager, or finance).
create or replace function app.promoter_summary(p_promoter uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_month date := date_trunc('month', (now() at time zone 'Asia/Baghdad'))::date;
  v_year date := date_trunc('year', (now() at time zone 'Asia/Baghdad'))::date;
begin
  if not (app.can_see_promoter(p_promoter) or app.has_permission('finance.view')) then perform app.forbid(); end if;
  return jsonb_build_object(
    'projects_total', (select count(*) from public.projects where promoter_id = p_promoter and deleted_at is null),
    'projects_active', (select count(*) from public.projects where promoter_id = p_promoter and status = 'active' and deleted_at is null),
    'projects_ended', (select count(*) from public.projects where promoter_id = p_promoter and status in ('expired', 'cancelled') and deleted_at is null),
    'projects_activation_pending', (select count(*) from public.projects where promoter_id = p_promoter and status = 'activation_pending' and deleted_at is null),
    'new_subscriptions', (select count(*) from public.commission_transactions where promoter_id = p_promoter and kind = 'first_sale' and status <> 'cancelled'),
    'renewals', (select count(*) from public.commission_transactions where promoter_id = p_promoter and kind = 'renewal' and status <> 'cancelled'),
    'commission_total', (select coalesce(sum(amount), 0) from public.commission_transactions where promoter_id = p_promoter and status <> 'cancelled'),
    'commission_pending', (select coalesce(sum(amount), 0) from public.commission_transactions where promoter_id = p_promoter and status = 'pending'),
    'commission_approved', (select coalesce(sum(amount), 0) from public.commission_transactions where promoter_id = p_promoter and status = 'approved'),
    'commission_paid', (select coalesce(sum(amount), 0) from public.commission_transactions where promoter_id = p_promoter and status = 'paid'),
    'earnings_month', (select coalesce(sum(amount), 0) from public.commission_transactions where promoter_id = p_promoter and status <> 'cancelled' and earned_on >= v_month),
    'earnings_year', (select coalesce(sum(amount), 0) from public.commission_transactions where promoter_id = p_promoter and status <> 'cancelled' and earned_on >= v_year)
  );
end $$;

-- ---------------------------------------------------------------------
-- Function privileges: internal helpers are NOT callable by the app role.
-- ---------------------------------------------------------------------
revoke execute on all functions in schema app from public;
grant execute on all functions in schema app to phoenix_app;
revoke execute on function app.ledger_append(ledger_entry_type, numeric, numeric, text, uuid, timestamptz, text, uuid, uuid, uuid, char) from phoenix_app;
revoke execute on function app.notify(uuid, text, text, text, text, text, jsonb) from phoenix_app;
revoke execute on function app.notify_roles(app_role[], text, text, text, text, text) from phoenix_app;
revoke execute on function app.accrue_commission(public.subscriptions, public.payments, commission_kind, uuid) from phoenix_app;
revoke execute on function app.audit_trigger() from phoenix_app;
