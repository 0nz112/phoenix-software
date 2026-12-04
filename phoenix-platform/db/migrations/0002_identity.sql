-- =====================================================================
-- PHOENIX — 0002 Identity: users, sessions, auth events, permissions, settings
-- =====================================================================

create table public.users (
  id                    uuid primary key default gen_random_uuid(),
  email                 citext unique,
  username              citext unique,
  password_hash         text not null,
  full_name             text not null check (length(trim(full_name)) between 2 and 120),
  phone                 text,
  whatsapp              text,
  avatar_path           text,
  role                  app_role not null default 'customer',
  is_active             boolean not null default true,
  must_change_password  boolean not null default false,
  password_changed_at   timestamptz,
  last_login_at         timestamptz,
  failed_login_count    integer not null default 0,
  locked_until          timestamptz,
  created_by            uuid references public.users(id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  deleted_at            timestamptz,
  constraint users_identifier_present check (email is not null or username is not null),
  constraint users_username_format check (username is null or username ~ '^[a-zA-Z0-9._-]{3,40}$')
);
create index users_role_idx on public.users(role) where deleted_at is null;
create trigger users_touch before update on public.users for each row execute function app.touch_updated_at();

-- Sessions: the cookie holds a random token; only its SHA-256 is stored.
create table public.sessions (
  id            text primary key,              -- hex sha256(token)
  user_id       uuid not null references public.users(id) on delete cascade,
  created_at    timestamptz not null default now(),
  expires_at    timestamptz not null,
  last_seen_at  timestamptz not null default now(),
  ip            inet,
  user_agent    text
);
create index sessions_user_idx on public.sessions(user_id);
create index sessions_expires_idx on public.sessions(expires_at);

create table public.password_reset_tokens (
  token_hash  text primary key,
  user_id     uuid not null references public.users(id) on delete cascade,
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);

create table public.login_events (
  id          bigint generated always as identity primary key,
  user_id     uuid references public.users(id) on delete set null,
  identifier  citext,
  success     boolean not null,
  reason      text,
  ip          inet,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index login_events_user_idx on public.login_events(user_id, created_at desc);
create index login_events_ident_idx on public.login_events(identifier, created_at desc);
create index login_events_ip_idx on public.login_events(ip, created_at desc);

-- ---------------------------------------------------------------------
-- Permissions (role → permission). Roles are fixed; permissions are data.
-- ---------------------------------------------------------------------
create table public.permissions (
  code        text primary key,
  group_name  text not null,
  description text not null
);

create table public.role_permissions (
  role        app_role not null,
  permission  text not null references public.permissions(code) on delete cascade,
  primary key (role, permission)
);

-- ---------------------------------------------------------------------
-- Company settings (single row, id = 1). Contains no secrets.
-- ---------------------------------------------------------------------
create table public.company_settings (
  id                     smallint primary key default 1 check (id = 1),
  company_name           text not null default 'PHOENIX',
  legal_name             text,
  logo_path              text,
  brand_colors           jsonb not null default '{}'::jsonb,
  contact                jsonb not null default '{}'::jsonb,
  social_links           jsonb not null default '{}'::jsonb,
  default_currency       char(3) not null default 'IQD',
  supported_currencies   text[] not null default array['IQD', 'USD'],
  default_theme          text not null default 'dark' check (default_theme in ('dark', 'light')),
  login_identifier       text not null default 'both' check (login_identifier in ('email', 'username', 'both')),
  subscription_settings  jsonb not null default '{"expiring_soon_days": 7, "reminder_days": [7, 3, 1, 0], "grace_days": 3}'::jsonb,
  notification_settings  jsonb not null default '{}'::jsonb,
  default_commission     jsonb not null default '{"first_sale_type": "percent", "first_sale_value": 20, "renewal_percent": 15, "renewal_eligible_months": null, "hold_days": 0}'::jsonb,
  updated_by             uuid references public.users(id),
  updated_at             timestamptz not null default now()
);
create trigger company_settings_touch before update on public.company_settings for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------
-- Identity helpers (SECURITY DEFINER so they can read users under RLS)
-- ---------------------------------------------------------------------
create or replace function app.user_role() returns app_role
language sql stable security definer set search_path = public, pg_temp as $$
  select u.role from public.users u
  where u.id = app.current_user_id() and u.is_active and u.deleted_at is null
$$;

create or replace function app.is_super_admin() returns boolean
language sql stable as $$ select coalesce(app.user_role() = 'super_admin', false) $$;

create or replace function app.is_admin() returns boolean
language sql stable as $$ select coalesce(app.user_role() in ('super_admin', 'admin'), false) $$;

create or replace function app.is_staff() returns boolean
language sql stable as $$ select coalesce(app.user_role() in ('super_admin', 'admin', 'sales_manager'), false) $$;

create or replace function app.has_permission(p text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when app.user_role() = 'super_admin' then true
    else exists (select 1 from public.role_permissions rp where rp.role = app.user_role() and rp.permission = p)
  end
$$;

create or replace function app.require_permission(p text) returns void
language plpgsql stable as $$
begin
  if not app.has_permission(p) then
    perform app.forbid('permission denied: ' || p);
  end if;
end $$;
