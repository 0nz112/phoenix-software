-- =====================================================================
-- PHOENIX — 0005 Support tickets, notifications, outbox, files, audit log
-- =====================================================================

create table public.support_tickets (
  id               uuid primary key default gen_random_uuid(),
  number           text not null unique default ('TCK-' || lpad(nextval('public.seq_ticket')::text, 6, '0')),
  customer_id      uuid not null references public.customers(id),
  subscription_id  uuid references public.subscriptions(id),
  type             ticket_type not null default 'support',
  subject          text not null check (length(trim(subject)) >= 3),
  description      text not null,
  status           ticket_status not null default 'open',
  priority         ticket_priority not null default 'normal',
  assigned_to      uuid references public.users(id),
  created_by       uuid references public.users(id),
  resolved_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index support_tickets_customer_idx on public.support_tickets(customer_id, created_at desc);
create index support_tickets_status_idx on public.support_tickets(status, priority);
create trigger support_tickets_touch before update on public.support_tickets for each row execute function app.touch_updated_at();

create table public.ticket_messages (
  id           uuid primary key default gen_random_uuid(),
  ticket_id    uuid not null references public.support_tickets(id) on delete cascade,
  author_id    uuid not null references public.users(id),
  body         text not null check (length(trim(body)) > 0),
  is_internal  boolean not null default false,
  created_at   timestamptz not null default now()
);
create index ticket_messages_ticket_idx on public.ticket_messages(ticket_id, created_at);

-- In-app notifications (one row per recipient).
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users(id) on delete cascade,
  type        text not null,
  title       text not null,
  body        text,
  link        text,
  data        jsonb not null default '{}'::jsonb,
  dedupe_key  text,
  read_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications(user_id, read_at, created_at desc);

-- Editable message templates (renewal reminders, etc.). Placeholders: {{customer_name}}, {{business_name}}, {{product_name}}, {{end_date}}, {{days_left}}, {{amount}}
create table public.notification_templates (
  key         text primary key,
  channel     message_channel not null default 'whatsapp',
  title       text not null,
  body        text not null,
  is_active   boolean not null default true,
  updated_by  uuid references public.users(id),
  updated_at  timestamptz not null default now()
);
create trigger notification_templates_touch before update on public.notification_templates for each row execute function app.touch_updated_at();

-- Outbound messages queue. Nothing is marked "sent" unless a real provider confirmed it.
create table public.message_outbox (
  id                 uuid primary key default gen_random_uuid(),
  channel            message_channel not null,
  to_address         text not null,
  template_key       text references public.notification_templates(key) on delete set null,
  subject            text,
  body               text not null,
  status             outbox_status not null default 'pending',
  attempts           integer not null default 0,
  provider_response  jsonb,
  entity_type        text,
  entity_id          uuid,
  created_by         uuid references public.users(id),
  created_at         timestamptz not null default now(),
  sent_at            timestamptz
);
create index message_outbox_status_idx on public.message_outbox(status, created_at);

-- Uploaded files metadata (bytes live on the Railway volume / object storage).
create table public.files (
  id           uuid primary key default gen_random_uuid(),
  visibility   text not null default 'private' check (visibility in ('public', 'private')),
  path         text not null unique,
  original_name text,
  mime_type    text not null,
  size_bytes   bigint not null check (size_bytes >= 0),
  owner_id     uuid references public.users(id) on delete set null,
  entity_type  text,
  entity_id    uuid,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Activity / audit log (append-only), filled by triggers on key tables.
-- ---------------------------------------------------------------------
create table public.activity_logs (
  id           bigint generated always as identity primary key,
  actor_id     uuid,
  action       text not null,
  entity_type  text not null,
  entity_id    text,
  changes      jsonb,
  created_at   timestamptz not null default now()
);
create index activity_logs_entity_idx on public.activity_logs(entity_type, entity_id, created_at desc);
create index activity_logs_actor_idx on public.activity_logs(actor_id, created_at desc);
create trigger activity_logs_immutable before update or delete on public.activity_logs for each row execute function app.block_mutation();

create or replace function app.audit_trigger() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) - 'password_hash' end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) - 'password_hash' end;
  v_changes jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(key, jsonb_build_object('from', v_old -> key, 'to', value))
      into v_changes
      from jsonb_each(v_new)
     where v_old -> key is distinct from value and key not in ('updated_at', 'last_seen_at', 'last_login_at', 'failed_login_count', 'locked_until');
    if v_changes is null then
      return new;
    end if;
  else
    v_changes := coalesce(v_new, v_old);
  end if;
  insert into public.activity_logs (actor_id, action, entity_type, entity_id, changes)
  values (app.current_user_id(), lower(tg_op), tg_table_name,
          coalesce(v_new ->> 'id', v_old ->> 'id', v_new ->> 'key', v_old ->> 'key'), v_changes);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'users', 'promoters', 'promoter_contracts', 'commission_rules', 'customers', 'businesses', 'products',
    'product_plans', 'leads', 'promoter_applications', 'projects', 'subscriptions', 'invoices', 'payments',
    'subscription_renewals', 'commission_transactions', 'promoter_payouts', 'expenses', 'support_tickets',
    'company_settings', 'notification_templates', 'role_permissions'
  ] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function app.audit_trigger()',
                   t || '_audit', t);
  end loop;
end $$;

-- Helper used by business functions to notify people.
create or replace function app.notify(p_user uuid, p_type text, p_title text, p_body text, p_link text default null,
                                      p_dedupe text default null, p_data jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_user is null then return; end if;
  insert into public.notifications (user_id, type, title, body, link, dedupe_key, data)
  values (p_user, p_type, p_title, p_body, p_link, p_dedupe, p_data)
  on conflict (user_id, dedupe_key) do nothing;
end $$;

create or replace function app.notify_roles(p_roles app_role[], p_type text, p_title text, p_body text,
                                            p_link text default null, p_dedupe text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.notifications (user_id, type, title, body, link, dedupe_key)
  select u.id, p_type, p_title, p_body, p_link, p_dedupe
    from public.users u
   where u.role = any(p_roles) and u.is_active and u.deleted_at is null
  on conflict (user_id, dedupe_key) do nothing;
end $$;
