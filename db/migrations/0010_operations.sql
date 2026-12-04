-- =====================================================================
-- PHOENIX — 0010 Operational functions for the admin, sales and customer areas
-- =====================================================================

-- Suspend / reactivate / cancel a subscription (documented, permission-checked).
create or replace function app.set_subscription_status(p_sub uuid, p_status subscription_status, p_reason text default null)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_sub public.subscriptions;
begin
  perform app.require_permission('subscriptions.manage');
  select * into v_sub from public.subscriptions where id = p_sub for update;
  if v_sub.id is null then raise exception using errcode = 'P0002', message = 'subscription not found'; end if;
  if p_status not in ('active', 'suspended', 'cancelled') then
    raise exception using errcode = '22023', message = 'unsupported status change';
  end if;
  if v_sub.status = 'cancelled' then raise exception using errcode = '22023', message = 'subscription is cancelled'; end if;
  if p_status = 'active' and (v_sub.status <> 'suspended' or v_sub.end_date < current_date) then
    raise exception using errcode = '22023', message = 'only a suspended, unexpired subscription can be reactivated';
  end if;
  if p_status = 'suspended' and v_sub.status <> 'active' then
    raise exception using errcode = '22023', message = 'only an active subscription can be suspended';
  end if;
  if p_status = 'cancelled' and coalesce(length(trim(p_reason)), 0) < 3 then
    raise exception using errcode = '22023', message = 'a reason is required';
  end if;
  update public.subscriptions
     set status = p_status,
         cancelled_at = case when p_status = 'cancelled' then now() else cancelled_at end,
         cancel_reason = case when p_status = 'cancelled' then p_reason else cancel_reason end
   where id = p_sub;
  update public.projects set status = p_status::text::project_status where id = v_sub.project_id;
  -- open invoices of a cancelled subscription are voided
  if p_status = 'cancelled' then
    update public.invoices set status = 'void', voided_at = now(), void_reason = 'إلغاء الاشتراك: ' || p_reason
     where subscription_id = p_sub and status = 'issued';
  end if;
  perform app.notify(v_sub.promoter_id, 'subscription.status', 'تغيرت حالة اشتراك عميلك',
                     case p_status when 'suspended' then 'تم إيقاف الاشتراك مؤقتاً' when 'cancelled' then 'تم إلغاء الاشتراك'
                     else 'تمت إعادة تفعيل الاشتراك' end, '/sales/projects/' || v_sub.project_id,
                     'sub.status:' || p_sub || ':' || p_status || ':' || now());
end $$;

-- Void an unpaid invoice.
create or replace function app.void_invoice(p_invoice uuid, p_reason text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_inv public.invoices;
begin
  perform app.require_permission('payments.record');
  if coalesce(length(trim(p_reason)), 0) < 3 then raise exception using errcode = '22023', message = 'a reason is required'; end if;
  select * into v_inv from public.invoices where id = p_invoice for update;
  if v_inv.id is null then raise exception using errcode = 'P0002', message = 'invoice not found'; end if;
  if v_inv.status <> 'issued' then raise exception using errcode = '22023', message = 'only unpaid invoices can be voided'; end if;
  if v_inv.kind = 'initial' then raise exception using errcode = '22023', message = 'cancel the subscription instead'; end if;
  update public.invoices set status = 'void', voided_at = now(), void_reason = p_reason where id = p_invoice;
end $$;

-- Convert a CRM lead into a project (customer + business + project), linking both ways.
create or replace function app.convert_lead(p_lead uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_lead public.leads;
  v_project uuid;
begin
  perform app.require_permission('leads.manage');
  perform app.require_permission('projects.manage');
  select * into v_lead from public.leads where id = p_lead and deleted_at is null for update;
  if v_lead.id is null then raise exception using errcode = 'P0002', message = 'lead not found'; end if;
  if v_lead.converted_project_id is not null then raise exception using errcode = '22023', message = 'lead already converted'; end if;
  v_project := app.rep_create_project(jsonb_build_object(
      'owner_name', v_lead.full_name, 'phone', v_lead.phone, 'project_name', coalesce(v_lead.business_name, v_lead.full_name),
      'activity_type', v_lead.activity_type, 'governorate', v_lead.governorate, 'city', v_lead.city,
      'product_id', coalesce(nullif(p ->> 'product_id', '')::uuid, v_lead.product_id),
      'notes', coalesce(v_lead.description, ''), 'status', 'interested') || coalesce(p, '{}'::jsonb));
  update public.projects set lead_id = v_lead.id where id = v_project;
  update public.leads set status = 'converted', converted_project_id = v_project where id = v_lead.id;
  return v_project;
end $$;

-- Super admin edits the permission matrix (super_admin always has everything).
create or replace function app.set_role_permission(p_role app_role, p_permission text, p_enabled boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not app.is_super_admin() then perform app.forbid('only a super admin can change permissions'); end if;
  if p_role = 'super_admin' then perform app.forbid('super admin always has every permission'); end if;
  if p_role = 'customer' then perform app.forbid('customers cannot receive staff permissions'); end if;
  if not exists (select 1 from public.permissions where code = p_permission) then
    raise exception using errcode = 'P0002', message = 'unknown permission';
  end if;
  if p_enabled then
    insert into public.role_permissions (role, permission) values (p_role, p_permission) on conflict do nothing;
  else
    delete from public.role_permissions where role = p_role and permission = p_permission;
  end if;
end $$;

-- Customer asks to renew (creates a support ticket of type renewal_request and notifies the team).
create or replace function app.customer_request_renewal(p_sub uuid, p_note text default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_sub public.subscriptions;
  v_id uuid;
  v_name text;
begin
  select * into v_sub from public.subscriptions where id = p_sub;
  if v_sub.id is null or v_sub.customer_id is distinct from app.my_customer_id() then perform app.forbid(); end if;
  if exists (select 1 from public.support_tickets where subscription_id = p_sub and type = 'renewal_request'
             and status in ('open', 'in_progress', 'waiting_customer')) then
    raise exception using errcode = '54000', message = 'a renewal request is already open';
  end if;
  select name into v_name from public.businesses where id = v_sub.business_id;
  insert into public.support_tickets (customer_id, subscription_id, type, subject, description, priority, created_by)
  values (v_sub.customer_id, p_sub, 'renewal_request', 'طلب تجديد اشتراك — ' || v_name,
          coalesce(nullif(trim(p_note), ''), 'أرغب بتجديد الاشتراك ' || v_sub.code), 'high', app.current_user_id())
  returning id into v_id;
  perform app.notify_roles(array['super_admin', 'admin']::app_role[], 'renewal.requested', 'طلب تجديد من عميل',
                           v_name || ' — ' || v_sub.code, '/admin/tickets/' || v_id, 'renewal.requested:' || v_id);
  perform app.notify(v_sub.promoter_id, 'renewal.requested', 'عميلك طلب التجديد', v_name, '/sales/projects/' || v_sub.project_id,
                     'renewal.requested:' || v_id);
  return v_id;
end $$;

-- Ticket notifications: staff reply → customer is notified; customer message → staff notified.
create or replace function app.ticket_message_notify() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  t public.support_tickets;
  v_customer_user uuid;
begin
  select * into t from public.support_tickets where id = new.ticket_id;
  select user_id into v_customer_user from public.customers where id = t.customer_id;
  if new.author_id = v_customer_user then
    perform app.notify_roles(array['super_admin', 'admin']::app_role[], 'ticket.message', 'رد جديد من عميل',
                             t.number || ' — ' || t.subject, '/admin/tickets/' || t.id, 'ticket.msg:' || new.id);
    if t.status = 'waiting_customer' then update public.support_tickets set status = 'in_progress' where id = t.id; end if;
  elsif not new.is_internal and v_customer_user is not null then
    perform app.notify(v_customer_user, 'ticket.reply', 'رد على طلبك', t.number || ' — ' || t.subject,
                       '/portal/tickets/' || t.id, 'ticket.msg:' || new.id);
  end if;
  return new;
end $$;
create trigger ticket_messages_notify after insert on public.ticket_messages
  for each row execute function app.ticket_message_notify();

create or replace function app.ticket_created_notify() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.type <> 'renewal_request' then
    perform app.notify_roles(array['super_admin', 'admin']::app_role[], 'ticket.created', 'طلب دعم جديد',
                             new.number || ' — ' || new.subject, '/admin/tickets/' || new.id, 'ticket.created:' || new.id);
  end if;
  return new;
end $$;
create trigger support_tickets_notify after insert on public.support_tickets
  for each row execute function app.ticket_created_notify();

revoke execute on function app.set_subscription_status(uuid, subscription_status, text), app.void_invoice(uuid, text),
  app.convert_lead(uuid, jsonb), app.set_role_permission(app_role, text, boolean), app.customer_request_renewal(uuid, text),
  app.ticket_message_notify(), app.ticket_created_notify() from public;
grant execute on function app.set_subscription_status(uuid, subscription_status, text), app.void_invoice(uuid, text),
  app.convert_lead(uuid, jsonb), app.set_role_permission(app_role, text, boolean), app.customer_request_renewal(uuid, text)
  to phoenix_app;
