-- =====================================================================
-- PHOENIX — 0003 Sales: promoters, contracts, customers, businesses,
--                       products, plans, leads, applications, projects
-- =====================================================================

-- Promoters = field sales representatives (users with role sales_rep).
create table public.promoters (
  id           uuid primary key references public.users(id) on delete restrict,
  code         text not null unique default ('PHX-R-' || lpad(nextval('public.seq_promoter')::text, 4, '0')),
  manager_id   uuid references public.users(id),
  governorate  text,
  city         text,
  hire_date    date not null default current_date,
  status       text not null default 'active' check (status in ('active', 'suspended', 'terminated')),
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index promoters_manager_idx on public.promoters(manager_id);
create trigger promoters_touch before update on public.promoters for each row execute function app.touch_updated_at();

-- Versioned commission contracts. Never edited in place: a new version closes the previous one.
create table public.promoter_contracts (
  id                       uuid primary key default gen_random_uuid(),
  promoter_id              uuid not null references public.promoters(id) on delete restrict,
  first_sale_type          commission_value_type not null,
  first_sale_value         numeric(14, 2) not null check (first_sale_value >= 0),
  renewal_percent          numeric(5, 2) not null default 0 check (renewal_percent between 0 and 100),
  renewal_eligible_months  integer check (renewal_eligible_months is null or renewal_eligible_months > 0),
  hold_days                integer not null default 0 check (hold_days >= 0),
  requires_full_payment    boolean not null default true,
  terms                    text,
  effective_from           date not null,
  effective_to             date,
  created_by               uuid references public.users(id),
  created_at               timestamptz not null default now(),
  constraint contract_percent_range check (first_sale_type <> 'percent' or first_sale_value <= 100),
  constraint contract_dates check (effective_to is null or effective_to >= effective_from),
  constraint contract_no_overlap exclude using gist (
    promoter_id with =,
    daterange(effective_from, coalesce(effective_to, 'infinity'::date), '[]') with &&
  )
);
create index promoter_contracts_promoter_idx on public.promoter_contracts(promoter_id, effective_from desc);

-- Contracts may only be closed (effective_to set once); everything else is immutable.
create or replace function app.contracts_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    perform app.forbid('promoter contracts cannot be deleted');
  end if;
  if (to_jsonb(new) - 'effective_to') is distinct from (to_jsonb(old) - 'effective_to')
     or (old.effective_to is not null and new.effective_to is distinct from old.effective_to) then
    perform app.forbid('promoter contracts are immutable; create a new contract version');
  end if;
  return new;
end $$;
create trigger promoter_contracts_guard before update or delete on public.promoter_contracts
  for each row execute function app.contracts_guard();

-- Company default commission rules (templates for new contracts, optionally per product).
create table public.commission_rules (
  id                       uuid primary key default gen_random_uuid(),
  name                     text not null,
  product_id               uuid,
  first_sale_type          commission_value_type not null default 'percent',
  first_sale_value         numeric(14, 2) not null default 0 check (first_sale_value >= 0),
  renewal_percent          numeric(5, 2) not null default 0 check (renewal_percent between 0 and 100),
  renewal_eligible_months  integer,
  is_active                boolean not null default true,
  created_by               uuid references public.users(id),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);
create trigger commission_rules_touch before update on public.commission_rules for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------
-- Customers & businesses
-- ---------------------------------------------------------------------
create table public.customers (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique default ('CUS-' || lpad(nextval('public.seq_customer')::text, 6, '0')),
  user_id      uuid unique references public.users(id) on delete set null,
  full_name    text not null check (length(trim(full_name)) >= 2),
  phone        text not null,
  whatsapp     text,
  email        citext,
  governorate  text,
  city         text,
  address      text,
  notes        text,
  promoter_id  uuid references public.promoters(id),
  created_by   uuid references public.users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);
create index customers_phone_idx on public.customers(phone);
create index customers_promoter_idx on public.customers(promoter_id);
create index customers_city_idx on public.customers(governorate, city);
create trigger customers_touch before update on public.customers for each row execute function app.touch_updated_at();

create table public.businesses (
  id             uuid primary key default gen_random_uuid(),
  customer_id    uuid not null references public.customers(id) on delete restrict,
  name           text not null check (length(trim(name)) >= 2),
  activity_type  text,
  governorate    text,
  city           text,
  address        text,
  phone          text,
  maps_url       text,
  notes          text,
  created_by     uuid references public.users(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
create index businesses_customer_idx on public.businesses(customer_id);
create trigger businesses_touch before update on public.businesses for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------
-- Products & plans (prices are data, never hard-coded)
-- ---------------------------------------------------------------------
create table public.products (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  name            text not null,
  tagline         text,
  description     text,
  category        text not null default 'saas',
  icon            text,
  cover_path      text,
  gallery         jsonb not null default '[]'::jsonb,
  features        jsonb not null default '[]'::jsonb,
  video_url       text,
  operating_cost  numeric(14, 2) not null default 0 check (operating_cost >= 0),
  status          text not null default 'active' check (status in ('active', 'paused', 'archived')),
  is_featured     boolean not null default false,
  sort_order      integer not null default 0,
  seo             jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz
);
create trigger products_touch before update on public.products for each row execute function app.touch_updated_at();

alter table public.commission_rules add constraint commission_rules_product_fk
  foreign key (product_id) references public.products(id) on delete cascade;

create table public.product_plans (
  id               uuid primary key default gen_random_uuid(),
  product_id       uuid not null references public.products(id) on delete cascade,
  name             text not null,
  description      text,
  monthly_price    numeric(14, 2) check (monthly_price is null or monthly_price >= 0),
  yearly_price     numeric(14, 2) check (yearly_price is null or yearly_price >= 0),
  setup_fee        numeric(14, 2) not null default 0 check (setup_fee >= 0),
  currency         char(3) not null default 'IQD',
  duration_months  integer not null default 1 check (duration_months > 0),
  features         jsonb not null default '[]'::jsonb,
  extras           jsonb not null default '[]'::jsonb,
  is_active        boolean not null default true,
  is_featured      boolean not null default false,
  sort_order       integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index product_plans_product_idx on public.product_plans(product_id);
create trigger product_plans_touch before update on public.product_plans for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------
-- Leads (website requests, referrals…) & promoter applications
-- ---------------------------------------------------------------------
create table public.leads (
  id                    uuid primary key default gen_random_uuid(),
  full_name             text not null,
  phone                 text not null,
  business_name         text,
  activity_type         text,
  governorate           text,
  city                  text,
  requested_service     text,
  product_id            uuid references public.products(id) on delete set null,
  description           text,
  budget                text,
  source                lead_source not null default 'website',
  status                lead_status not null default 'new',
  assigned_to           uuid references public.users(id),
  converted_project_id  uuid,
  meta                  jsonb not null default '{}'::jsonb,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  deleted_at            timestamptz
);
create index leads_status_idx on public.leads(status, created_at desc);
create index leads_assigned_idx on public.leads(assigned_to);
create trigger leads_touch before update on public.leads for each row execute function app.touch_updated_at();

create table public.promoter_applications (
  id                     uuid primary key default gen_random_uuid(),
  full_name              text not null,
  phone                  text not null,
  whatsapp               text,
  governorate            text not null,
  area                   text,
  age                    integer check (age is null or age between 16 and 80),
  experience             text,
  has_sales_experience   boolean not null default false,
  has_transport          boolean not null default false,
  availability           text,
  motivation             text,
  cv_path                text,
  status                 application_status not null default 'new',
  reviewed_by            uuid references public.users(id),
  review_notes           text,
  interview_at           timestamptz,
  converted_user_id      uuid references public.users(id),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index promoter_applications_status_idx on public.promoter_applications(status, created_at desc);
create trigger promoter_applications_touch before update on public.promoter_applications for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------
-- Projects (a deal for one business, owned by one promoter)
-- ---------------------------------------------------------------------
create table public.projects (
  id                    uuid primary key default gen_random_uuid(),
  code                  text not null unique default ('PRJ-' || lpad(nextval('public.seq_project')::text, 6, '0')),
  business_id           uuid not null references public.businesses(id) on delete restrict,
  customer_id           uuid not null references public.customers(id) on delete restrict,
  promoter_id           uuid references public.promoters(id),
  product_id            uuid not null references public.products(id),
  plan_id               uuid references public.product_plans(id),
  status                project_status not null default 'lead_new',
  agreed_price          numeric(14, 2) check (agreed_price is null or agreed_price >= 0),
  currency              char(3) not null default 'IQD',
  billing_cycle         billing_cycle not null default 'monthly',
  proposed_start_date   date,
  proposed_end_date     date,
  notes                 text,
  lead_id               uuid references public.leads(id) on delete set null,
  approved_by           uuid references public.users(id),
  approved_at           timestamptz,
  created_by            uuid references public.users(id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  deleted_at            timestamptz,
  constraint projects_dates check (proposed_end_date is null or proposed_start_date is null or proposed_end_date >= proposed_start_date)
);
create index projects_promoter_idx on public.projects(promoter_id, status);
create index projects_customer_idx on public.projects(customer_id);
create index projects_status_idx on public.projects(status);
create trigger projects_touch before update on public.projects for each row execute function app.touch_updated_at();

alter table public.leads add constraint leads_converted_project_fk
  foreign key (converted_project_id) references public.projects(id) on delete set null;

-- Owner connections (migrations, cron, trusted system jobs) have no app.user_id.
-- (SET ROLE survives inside SECURITY DEFINER functions, so this cannot be spoofed by the app role.)
create or replace function app.user_id_is_system() returns boolean
language sql stable as $$ select app.current_user_id() is null and coalesce(current_setting('role', true), 'none') <> 'phoenix_app' $$;

-- Field reps may move their own deal through the pre-sale pipeline only.
create or replace function app.projects_guard() returns trigger
language plpgsql as $$
declare
  pre_sale project_status[] := array['lead_new', 'visited', 'interested', 'awaiting_agreement', 'agreed']::project_status[];
begin
  if app.is_staff() or app.user_id_is_system() then
    return new;
  end if;
  if new.promoter_id is distinct from old.promoter_id
     or new.customer_id is distinct from old.customer_id
     or new.business_id is distinct from old.business_id
     or new.approved_by is distinct from old.approved_by
     or new.approved_at is distinct from old.approved_at
     or new.deleted_at is distinct from old.deleted_at then
    perform app.forbid('only management can change ownership, approval or deletion of a project');
  end if;
  if not (old.status = any(pre_sale)) then
    if (to_jsonb(new) - 'notes' - 'updated_at') is distinct from (to_jsonb(old) - 'notes' - 'updated_at') then
      perform app.forbid('project is already approved; only management can change it');
    end if;
  elsif not (new.status = any(pre_sale)) then
    perform app.forbid('sales reps cannot activate subscriptions');
  end if;
  return new;
end $$;

create trigger projects_guard before update on public.projects for each row execute function app.projects_guard();

create table public.project_communications (
  id                 uuid primary key default gen_random_uuid(),
  project_id         uuid not null references public.projects(id) on delete cascade,
  author_id          uuid not null references public.users(id),
  channel            text not null default 'note' check (channel in ('visit', 'call', 'whatsapp', 'meeting', 'email', 'note')),
  summary            text not null check (length(trim(summary)) > 0),
  occurred_at        timestamptz not null default now(),
  next_follow_up_at  timestamptz,
  created_at         timestamptz not null default now()
);
create index project_communications_project_idx on public.project_communications(project_id, occurred_at desc);
create trigger project_communications_immutable before update or delete on public.project_communications
  for each row execute function app.block_mutation();
