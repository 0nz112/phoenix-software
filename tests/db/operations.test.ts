/**
 * Database tests for the operational functions added in phases 3–6
 * (CRM conversion, subscription status, invoice voiding, permission matrix,
 * customer renewal requests and support tickets), run through phoenix_app + RLS.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Pool } from "pg";
import type { DbAccess } from "../../src/lib/db/core";
import { createSuperAdmin, expectDenied, FAKE_HASH, freshDatabase } from "../helpers";

let db: DbAccess;
let pool: Pool;
const ids: Record<string, string> = {};

const createUser = (actor: string, payload: Record<string, unknown>) =>
  db.asUser(actor, async (q) => (await q.one<{ id: string }>("select app.admin_create_user($1::jsonb) as id", [JSON.stringify({ password_hash: FAKE_HASH, ...payload })]))!.id);
const val = async <T = unknown>(who: string, sql: string, params: unknown[] = []) =>
  db.asUser(ids[who], async (q) => (await q.one<{ v: T }>(sql, params))?.v as T);

beforeAll(async () => {
  ({ db, pool } = await freshDatabase("phoenix_operations"));
  ids.root = await createSuperAdmin(db);
  ids.admin = await createUser(ids.root, { email: "admin@ops.test", full_name: "Ops Admin", role: "admin" });
  ids.rep = await createUser(ids.admin, {
    username: "rep.ops", full_name: "Rep", role: "sales_rep", phone: "07700000009",
    contract: { first_sale_type: "percent", first_sale_value: 10, renewal_percent: 10, effective_from: "2026-01-01" },
  });
  await db.asUser(ids.admin, async (q) => {
    ids.product = (await q.one<{ id: string }>("insert into products (slug, name, category) values ('ops-menu', 'منيو تجريبي', 'menu') returning id"))!.id;
  });
});
afterAll(async () => { await pool?.end(); });

describe("CRM: public lead → notes → conversion", () => {
  it("a visitor submits a lead; only staff can convert it, exactly once", async () => {
    ids.lead = (await db.asPublic(async (q) => (await q.one<{ id: string }>("select app.submit_lead($1::jsonb) as id", [JSON.stringify({
      full_name: "زبون الموقع", phone: "07809990000", business_name: "مقهى الاختبار", governorate: "بغداد", product_id: ids.product,
    })]))!.id));
    await expectDenied(db.asUser(ids.rep, (q) => q.query("select app.convert_lead($1, '{}'::jsonb)", [ids.lead])));
    ids.project = (await val<string>("admin", "select app.convert_lead($1, $2::jsonb) as v", [ids.lead, JSON.stringify({ promoter_id: ids.rep, agreed_price: 75000 })]))!;
    const lead = await db.asUser(ids.admin, (q) => q.one("select status, converted_project_id from leads where id = $1", [ids.lead]));
    expect(lead).toMatchObject({ status: "converted", converted_project_id: ids.project });
    await expect(db.asUser(ids.admin, (q) => q.query("select app.convert_lead($1, '{}'::jsonb)", [ids.lead]))).rejects.toThrow(/already converted/);
  });

  it("lead notes are append-only", async () => {
    await db.asUser(ids.admin, (q) => q.query("insert into lead_notes (lead_id, author_id, note) values ($1, app.current_user_id(), 'اتصلت به')", [ids.lead]));
    await expect(db.asUser(ids.admin, (q) => q.query("update lead_notes set note = 'x'"))).rejects.toThrow();
    await expect(db.asUser(ids.admin, (q) => q.query("delete from lead_notes"))).rejects.toThrow();
  });
});

describe("Subscriptions and invoices", () => {
  it("approve + pay activates; reps cannot suspend; admin suspends and reactivates; cancel needs a reason", async () => {
    ids.sub = (await val<string>("admin", "select app.approve_project($1, current_date) as v", [ids.project]))!;
    const inv = await val<string>("admin", "select id as v from invoices where subscription_id = $1", [ids.sub]);
    await val("admin", "select app.record_payment($1, 'cash') as v", [inv]);
    await expectDenied(db.asUser(ids.rep, (q) => q.query("select app.set_subscription_status($1, 'suspended')", [ids.sub])));
    await db.asUser(ids.admin, (q) => q.query("select app.set_subscription_status($1, 'suspended', 'تأخر')", [ids.sub]));
    expect(await val("admin", "select status as v from subscriptions where id = $1", [ids.sub])).toBe("suspended");
    await db.asUser(ids.admin, (q) => q.query("select app.set_subscription_status($1, 'active')", [ids.sub]));
    expect(await val("admin", "select status as v from subscriptions where id = $1", [ids.sub])).toBe("active");
    await expect(db.asUser(ids.admin, (q) => q.query("select app.set_subscription_status($1, 'cancelled', '')", [ids.sub]))).rejects.toThrow(/reason/);
  });

  it("paid or initial invoices can't be voided", async () => {
    const inv = await val<string>("admin", "select id as v from invoices where subscription_id = $1", [ids.sub]);
    await expect(db.asUser(ids.admin, (q) => q.query("select app.void_invoice($1, 'خطأ')", [inv]))).rejects.toThrow(/unpaid/);
    await expectDenied(db.asUser(ids.rep, (q) => q.query("select app.void_invoice($1, 'خطأ')", [inv])));
  });
});

describe("Permission matrix", () => {
  it("only the super admin can change role permissions, never for super_admin or customers", async () => {
    await expectDenied(db.asUser(ids.admin, (q) => q.query("select app.set_role_permission('sales_rep', 'reports.view', true)")));
    await db.asUser(ids.root, (q) => q.query("select app.set_role_permission('sales_manager', 'reports.view', true)"));
    expect(await val("root", "select count(*)::int as v from role_permissions where role = 'sales_manager' and permission = 'reports.view'")).toBe(1);
    await expectDenied(db.asUser(ids.root, (q) => q.query("select app.set_role_permission('customer', 'reports.view', true)")));
  });
});

describe("Customer portal: renewal requests and support tickets", () => {
  beforeAll(async () => {
    const cust = await val<string>("admin", "select customer_id as v from projects where id = $1", [ids.project]);
    ids.customer = await createUser(ids.admin, { email: "c1@ops.test", full_name: "عميل 1", role: "customer", customer_id: cust });
    const other = await db.asUser(ids.rep, async (q) => (await q.one<{ v: string }>("select app.rep_create_project($1::jsonb) as v", [JSON.stringify({
      project_name: "متجر آخر", owner_name: "عميل 2", phone: "07801234567", governorate: "أربيل", product_id: ids.product, status: "interested" })]))!.v);
    const cust2 = await val<string>("admin", "select customer_id as v from projects where id = $1", [other]);
    ids.customer2 = await createUser(ids.admin, { email: "c2@ops.test", full_name: "عميل 2", role: "customer", customer_id: cust2 });
  });

  it("a customer requests renewal of their own subscription once; others can't", async () => {
    await expectDenied(db.asUser(ids.customer2, (q) => q.query("select app.customer_request_renewal($1)", [ids.sub])));
    const t = await val<string>("customer", "select app.customer_request_renewal($1, 'سنة كاملة') as v", [ids.sub]);
    expect(await val("admin", "select type as v from support_tickets where id = $1", [t])).toBe("renewal_request");
    await expect(db.asUser(ids.customer, (q) => q.query("select app.customer_request_renewal($1)", [ids.sub]))).rejects.toThrow(/already open/);
    const notes = await val<number>("admin", "select count(*)::int as v from notifications where user_id = app.current_user_id() and type = 'renewal.requested'");
    expect(notes).toBe(1);
  });

  it("tickets: isolation between customers, internal notes hidden, customers can't change status", async () => {
    ids.ticket = (await val<string>("customer", `insert into support_tickets (customer_id, type, subject, description, created_by)
      values (app.my_customer_id(), 'support', 'مشكلة', 'تفاصيل', app.current_user_id()) returning id as v`))!;
    await expectDenied(db.asUser(ids.customer2, (q) => q.query(`insert into support_tickets (customer_id, type, subject, description, created_by)
      values ((select customer_id from support_tickets limit 1), 'support', 'x', 'x', app.current_user_id())`)));
    expect(await db.asUser(ids.customer2, (q) => q.query("select 1 from support_tickets"))).toHaveLength(0);
    await db.asUser(ids.admin, (q) => q.query("insert into ticket_messages (ticket_id, author_id, body, is_internal) values ($1, app.current_user_id(), 'داخلي', true), ($1, app.current_user_id(), 'رد عام', false)", [ids.ticket]));
    const seen = await db.asUser(ids.customer, (q) => q.query<{ body: string }>("select body from ticket_messages where ticket_id = $1", [ids.ticket]));
    expect(seen.map((m) => m.body)).toEqual(["رد عام"]);
    await expectDenied(db.asUser(ids.customer, (q) => q.query("insert into ticket_messages (ticket_id, author_id, body, is_internal) values ($1, app.current_user_id(), 'x', true)", [ids.ticket])));
    const upd = await db.asUser(ids.customer, (q) => q.query("update support_tickets set status = 'closed' where id = $1 returning id", [ids.ticket])).catch(() => []);
    expect(upd).toHaveLength(0);
    expect(await val<number>("customer", "select count(*)::int as v from notifications where user_id = app.current_user_id() and type = 'ticket.reply'")).toBe(1);
  });
});
