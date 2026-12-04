-- =====================================================================
-- PHOENIX — 0006 Grants & Row Level Security for the phoenix_app role
-- Rule of thumb: phoenix_app can READ what its user may see, and can
-- WRITE directly only low-risk data. Money, roles and commissions are
-- written exclusively through SECURITY DEFINER functions (0007).
-- =====================================================================

-- Visibility helpers ----------------------------------------------------
create or replace function app.manages_promoter(p_promoter uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.promoters p where p.id = p_promoter and p.manager_id = app.current_user_id())
$$;

-- Can the current user see records owned by this promoter?
create or replace function app.can_see_promoter(p_promoter uuid) returns boolean
language sql stable as $$
  select app.is_admin()
      or (p_promoter is not null and p_promoter = app.current_user_id() and app.user_role() = 'sales_rep')
      or (app.user_role() = 'sales_manager' and (p_promoter = app.current_user_id() or app.manages_promoter(p_promoter)))
$$;

create or replace function app.my_customer_id() returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select c.id from public.customers c
   where c.user_id = app.current_user_id() and c.deleted_at is null and app.user_role() = 'customer'
$$;

create or replace function app.can_see_customer(p_customer uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select app.is_admin()
      or p_customer = app.my_customer_id()
      or exists (select 1 from public.customers c where c.id = p_customer and c.promoter_id is not null and app.can_see_promoter(c.promoter_id))
      or exists (select 1 from public.projects pr where pr.customer_id = p_customer and pr.promoter_id is not null and app.can_see_promoter(pr.promoter_id))
$$;

create or replace function app.can_see_subscription(p_sub uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.subscriptions s
     where s.id = p_sub
       and (app.is_admin() or app.can_see_promoter(s.promoter_id) or s.customer_id = app.my_customer_id())
  )
$$;

-- Grants -----------------------------------------------------------------
grant execute on all functions in schema app to phoenix_app;
grant usage on all sequences in schema public to phoenix_app;

-- users: password hash & lockout counters are never readable by the app role.
grant select (id, email, username, full_name, phone, whatsapp, avatar_path, role, is_active, must_change_password,
              password_changed_at, last_login_at, created_by, created_at, updated_at, deleted_at)
  on public.users to phoenix_app;
grant update (full_name, phone, whatsapp, avatar_path) on public.users to phoenix_app;

grant select on public.login_events to phoenix_app;
grant select on public.permissions, public.role_permissions to phoenix_app;
grant select on public.company_settings to phoenix_app;
grant select on public.promoters, public.promoter_contracts, public.commission_rules to phoenix_app;
grant select on public.customers to phoenix_app;
grant insert (full_name, phone, whatsapp, email, governorate, city, address, notes, promoter_id, created_by) on public.customers to phoenix_app;
grant update (full_name, phone, whatsapp, email, governorate, city, address, notes) on public.customers to phoenix_app;
grant select, insert, update on public.businesses to phoenix_app;
grant select on public.products, public.product_plans to phoenix_app;
grant select, update on public.leads to phoenix_app;
grant select, update on public.promoter_applications to phoenix_app;
grant select, update on public.projects to phoenix_app;
grant select, insert on public.project_communications to phoenix_app;
grant select on public.subscriptions, public.invoices, public.payments, public.subscription_renewals,
                public.commission_transactions, public.promoter_payouts, public.expenses, public.ledger_entries to phoenix_app;
grant select, update on public.support_tickets to phoenix_app;
grant insert (customer_id, subscription_id, type, subject, description, priority, created_by) on public.support_tickets to phoenix_app;
grant select, insert on public.ticket_messages to phoenix_app;
grant select, update (read_at) on public.notifications to phoenix_app;
grant select on public.notification_templates to phoenix_app;
grant select on public.message_outbox to phoenix_app;
grant select, insert on public.files to phoenix_app;
grant select on public.activity_logs to phoenix_app;
-- sessions & password_reset_tokens: no grants at all (server/system only).

-- Enable RLS everywhere ---------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- users
create policy users_select on public.users for select to phoenix_app using (
  id = app.current_user_id()
  or app.is_admin()
  or (app.user_role() = 'sales_manager' and (app.manages_promoter(id) or role = 'sales_rep'))
);
create policy users_update_self on public.users for update to phoenix_app
  using (id = app.current_user_id()) with check (id = app.current_user_id());

create policy login_events_select on public.login_events for select to phoenix_app
  using (user_id = app.current_user_id() or app.is_admin());

create policy permissions_select on public.permissions for select to phoenix_app using (app.current_user_id() is not null);
create policy role_permissions_select on public.role_permissions for select to phoenix_app using (app.current_user_id() is not null);
create policy company_settings_select on public.company_settings for select to phoenix_app using (true);

-- promoters & contracts
create policy promoters_select on public.promoters for select to phoenix_app using (app.can_see_promoter(id));
create policy promoter_contracts_select on public.promoter_contracts for select to phoenix_app using (app.can_see_promoter(promoter_id));
create policy commission_rules_select on public.commission_rules for select to phoenix_app using (app.is_staff());

-- customers & businesses
create policy customers_select on public.customers for select to phoenix_app using (app.can_see_customer(id));
create policy customers_insert on public.customers for insert to phoenix_app with check (
  app.is_admin() or (app.user_role() in ('sales_rep', 'sales_manager') and promoter_id = app.current_user_id())
);
create policy customers_update on public.customers for update to phoenix_app
  using (app.is_admin() or (promoter_id is not null and app.can_see_promoter(promoter_id)))
  with check (app.is_admin() or (promoter_id is not null and app.can_see_promoter(promoter_id)));

create policy businesses_select on public.businesses for select to phoenix_app using (app.can_see_customer(customer_id));
create policy businesses_insert on public.businesses for insert to phoenix_app with check (
  app.is_admin() or exists (select 1 from public.customers c where c.id = customer_id and c.promoter_id = app.current_user_id())
);
create policy businesses_update on public.businesses for update to phoenix_app
  using (app.is_admin() or exists (select 1 from public.customers c where c.id = customer_id and c.promoter_id is not null and app.can_see_promoter(c.promoter_id)))
  with check (app.is_admin() or exists (select 1 from public.customers c where c.id = customer_id and c.promoter_id is not null and app.can_see_promoter(c.promoter_id)));

-- catalogue: public reads active items; staff sees all
create policy products_select on public.products for select to phoenix_app
  using ((status = 'active' and deleted_at is null) or app.is_staff());
create policy product_plans_select on public.product_plans for select to phoenix_app
  using ((is_active and exists (select 1 from public.products p where p.id = product_id and p.status = 'active' and p.deleted_at is null)) or app.is_staff());

-- leads & applications
create policy leads_select on public.leads for select to phoenix_app
  using (app.is_staff() or assigned_to = app.current_user_id());
create policy leads_update on public.leads for update to phoenix_app
  using (app.is_staff() or assigned_to = app.current_user_id())
  with check (app.is_staff() or assigned_to = app.current_user_id());
create policy applications_select on public.promoter_applications for select to phoenix_app using (app.is_staff());
create policy applications_update on public.promoter_applications for update to phoenix_app using (app.is_staff()) with check (app.is_staff());

-- projects
create policy projects_select on public.projects for select to phoenix_app using (
  app.is_admin() or app.can_see_promoter(promoter_id) or customer_id = app.my_customer_id()
);
create policy projects_update on public.projects for update to phoenix_app
  using (app.is_admin() or app.can_see_promoter(promoter_id))
  with check (app.is_admin() or app.can_see_promoter(promoter_id));

create policy project_comms_select on public.project_communications for select to phoenix_app using (
  exists (select 1 from public.projects p where p.id = project_id and (app.is_admin() or app.can_see_promoter(p.promoter_id)))
);
create policy project_comms_insert on public.project_communications for insert to phoenix_app with check (
  author_id = app.current_user_id()
  and exists (select 1 from public.projects p where p.id = project_id and (app.is_admin() or app.can_see_promoter(p.promoter_id)))
);

-- billing (read-only for the app role)
create policy subscriptions_select on public.subscriptions for select to phoenix_app using (
  app.is_admin() or app.can_see_promoter(promoter_id) or customer_id = app.my_customer_id()
);
create policy invoices_select on public.invoices for select to phoenix_app using (
  app.has_permission('finance.view') or customer_id = app.my_customer_id()
  or (subscription_id is not null and app.can_see_subscription(subscription_id))
);
create policy payments_select on public.payments for select to phoenix_app using (
  app.has_permission('finance.view') or customer_id = app.my_customer_id()
  or (subscription_id is not null and app.can_see_subscription(subscription_id))
);
create policy renewals_select on public.subscription_renewals for select to phoenix_app using (app.can_see_subscription(subscription_id));

create policy commissions_select on public.commission_transactions for select to phoenix_app using (
  app.has_permission('finance.view') or app.can_see_promoter(promoter_id)
);
create policy payouts_select on public.promoter_payouts for select to phoenix_app using (
  app.has_permission('finance.view') or app.can_see_promoter(promoter_id)
);
create policy expenses_select on public.expenses for select to phoenix_app using (app.has_permission('finance.view'));
create policy ledger_select on public.ledger_entries for select to phoenix_app using (app.has_permission('finance.view'));

-- support
create policy tickets_select on public.support_tickets for select to phoenix_app using (
  app.is_staff() or customer_id = app.my_customer_id()
);
create policy tickets_insert on public.support_tickets for insert to phoenix_app with check (
  (app.is_staff() or customer_id = app.my_customer_id())
  and created_by = app.current_user_id()
  and (subscription_id is null or app.can_see_subscription(subscription_id))
);
create policy tickets_update on public.support_tickets for update to phoenix_app
  using (app.is_staff()) with check (app.is_staff());

create policy ticket_messages_select on public.ticket_messages for select to phoenix_app using (
  app.is_staff()
  or (not is_internal and exists (select 1 from public.support_tickets t where t.id = ticket_id and t.customer_id = app.my_customer_id()))
);
create policy ticket_messages_insert on public.ticket_messages for insert to phoenix_app with check (
  author_id = app.current_user_id()
  and (app.is_staff()
       or (not is_internal and exists (select 1 from public.support_tickets t where t.id = ticket_id and t.customer_id = app.my_customer_id())))
);

-- notifications: strictly personal
create policy notifications_select on public.notifications for select to phoenix_app using (user_id = app.current_user_id());
create policy notifications_update on public.notifications for update to phoenix_app
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id());

create policy templates_select on public.notification_templates for select to phoenix_app using (app.is_staff());
create policy outbox_select on public.message_outbox for select to phoenix_app using (app.is_staff());

create policy files_select on public.files for select to phoenix_app using (
  visibility = 'public' or owner_id = app.current_user_id() or app.is_staff()
);
create policy files_insert on public.files for insert to phoenix_app with check (owner_id = app.current_user_id());

create policy activity_logs_select on public.activity_logs for select to phoenix_app using (app.is_admin());

-- ---------------------------------------------------------------------
-- Management writes that are safe to do directly (permission-gated by RLS)
-- ---------------------------------------------------------------------
grant insert, update on public.products, public.product_plans to phoenix_app;
create policy products_write on public.products for insert to phoenix_app with check (app.has_permission('products.manage'));
create policy products_update on public.products for update to phoenix_app
  using (app.has_permission('products.manage')) with check (app.has_permission('products.manage'));
create policy plans_write on public.product_plans for insert to phoenix_app with check (app.has_permission('products.manage'));
create policy plans_update on public.product_plans for update to phoenix_app
  using (app.has_permission('products.manage')) with check (app.has_permission('products.manage'));

grant update (company_name, legal_name, logo_path, brand_colors, contact, social_links, default_currency, supported_currencies,
              default_theme, login_identifier, subscription_settings, notification_settings, default_commission, updated_by)
  on public.company_settings to phoenix_app;
create policy company_settings_update on public.company_settings for update to phoenix_app
  using (app.has_permission('settings.manage')) with check (app.has_permission('settings.manage'));

grant insert, update on public.notification_templates to phoenix_app;
create policy templates_insert on public.notification_templates for insert to phoenix_app with check (app.has_permission('settings.manage'));
create policy templates_update on public.notification_templates for update to phoenix_app
  using (app.has_permission('settings.manage')) with check (app.has_permission('settings.manage'));

grant insert, update on public.commission_rules to phoenix_app;
create policy commission_rules_insert on public.commission_rules for insert to phoenix_app with check (app.has_permission('promoters.manage_contracts'));
create policy commission_rules_update on public.commission_rules for update to phoenix_app
  using (app.has_permission('promoters.manage_contracts')) with check (app.has_permission('promoters.manage_contracts'));

grant insert on public.leads to phoenix_app;
create policy leads_insert on public.leads for insert to phoenix_app with check (app.is_staff());

grant update (manager_id, governorate, city, status, notes) on public.promoters to phoenix_app;
create policy promoters_update on public.promoters for update to phoenix_app
  using (app.has_permission('promoters.manage')) with check (app.has_permission('promoters.manage'));

grant insert on public.message_outbox to phoenix_app;
create policy outbox_insert on public.message_outbox for insert to phoenix_app with check (app.is_staff() and created_by = app.current_user_id());
