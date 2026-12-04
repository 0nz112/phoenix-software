-- =====================================================================
-- PHOENIX — 0001 Foundation: extensions, application role, enums, helpers
-- =====================================================================
-- Security model
--   * Migrations run as the database owner (Railway: "postgres").
--   * Every request from a signed-in user runs inside a transaction that does
--       SET LOCAL ROLE phoenix_app;  set_config('app.user_id', <uuid>, true)
--     phoenix_app is NOT a superuser and does not own tables, so Row Level
--     Security is always enforced for it, even if the API layer had a bug.
--   * Sensitive writes (money, commissions, roles) go through SECURITY DEFINER
--     functions that re-check the caller's role/permissions inside the DB.
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists citext;
create extension if not exists btree_gist;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'phoenix_app') then
    create role phoenix_app nologin noinherit;
  end if;
end $$;

-- The connecting (owner) role must be able to SET ROLE phoenix_app.
do $$
begin
  execute format('grant phoenix_app to %I', current_user);
exception when others then
  raise notice 'grant phoenix_app to % skipped: %', current_user, sqlerrm;
end $$;

create schema if not exists app;
grant usage on schema app to phoenix_app;
grant usage on schema public to phoenix_app;
revoke create on schema public from public;

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
create type app_role as enum ('super_admin', 'admin', 'sales_manager', 'sales_rep', 'customer');

create type project_status as enum (
  'lead_new',            -- Lead جديد
  'visited',             -- تمت الزيارة
  'interested',          -- مهتم
  'awaiting_agreement',  -- بانتظار الاتفاق
  'agreed',              -- تم الاتفاق
  'activation_pending',  -- اشتراك قيد التفعيل
  'active',              -- اشتراك نشط
  'suspended',           -- اشتراك متوقف
  'expired',             -- اشتراك منتهٍ
  'cancelled'            -- تم إلغاء الاشتراك
);

create type subscription_status as enum ('pending', 'active', 'suspended', 'cancelled', 'expired');
create type billing_cycle as enum ('monthly', 'quarterly', 'semiannual', 'yearly', 'one_time');
create type invoice_status as enum ('issued', 'paid', 'void');
create type payment_kind as enum ('initial', 'renewal', 'setup_fee', 'other', 'reversal');
create type payment_method as enum ('cash', 'zaincash', 'qi_card', 'bank_transfer', 'card', 'other');
create type commission_kind as enum ('first_sale', 'renewal', 'adjustment', 'reversal');
create type commission_status as enum ('pending', 'approved', 'paid', 'cancelled');
create type commission_value_type as enum ('percent', 'fixed');
create type lead_status as enum ('new', 'contacted', 'qualified', 'proposal', 'converted', 'lost');
create type lead_source as enum ('website', 'custom_request', 'service_page', 'referral', 'field', 'whatsapp', 'phone', 'social', 'other');
create type application_status as enum ('new', 'reviewing', 'interview', 'accepted', 'rejected', 'converted');
create type ticket_type as enum ('support', 'change_request', 'renewal_request', 'billing', 'other');
create type ticket_status as enum ('open', 'in_progress', 'waiting_customer', 'resolved', 'closed');
create type ticket_priority as enum ('low', 'normal', 'high', 'urgent');
create type expense_category as enum ('salaries', 'rent', 'marketing', 'operations', 'hosting', 'transport', 'equipment', 'taxes', 'other');
create type ledger_entry_type as enum (
  'payment_received', 'payment_reversed',
  'commission_accrued', 'commission_reversed',
  'payout_made',
  'expense_recorded', 'expense_reversed',
  'adjustment'
);
create type message_channel as enum ('in_app', 'whatsapp', 'email', 'sms', 'telegram', 'push');
create type outbox_status as enum ('pending', 'sent', 'failed', 'skipped_not_configured');

-- ---------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------
create or replace function app.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function app.current_user_id() returns uuid
language sql stable as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;

create or replace function app.forbid(msg text default 'forbidden') returns void
language plpgsql as $$
begin
  raise exception using errcode = '42501', message = msg;
end $$;

-- Rows of append-only tables may never be updated or deleted (fix with reversals).
create or replace function app.block_mutation() returns trigger
language plpgsql as $$
begin
  raise exception using errcode = '42501',
    message = format('%s is append-only: record a reversal/adjustment instead of %s', tg_table_name, lower(tg_op));
end $$;

create sequence public.seq_receipt;
create sequence public.seq_invoice;
create sequence public.seq_project;
create sequence public.seq_subscription;
create sequence public.seq_ticket;
create sequence public.seq_payout;
create sequence public.seq_expense;
create sequence public.seq_promoter;
create sequence public.seq_customer;
