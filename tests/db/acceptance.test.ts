/**
 * Acceptance tests (brief §17) executed against a real PostgreSQL database
 * with the production migrations, through the same restricted role (phoenix_app)
 * and RLS the application uses.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Pool } from "pg";
import type { DbAccess } from "../../src/lib/db/core";
import { createSuperAdmin, expectDenied, FAKE_HASH, freshDatabase } from "../helpers";

let db: DbAccess;
let pool: Pool;
const ids: Record<string, string> = {};

async function createUser(actor: string, payload: Record<string, unknown>) {
  return db.asUser(actor, async (q) => {
    const r = await q.one<{ id: string }>("select app.admin_create_user($1::jsonb) as id", [
      JSON.stringify({ password_hash: FAKE_HASH, ...payload }),
    ]);
    return r!.id;
  });
}

const as = (who: string) => <T>(fn: Parameters<DbAccess["asUser"]>[1]) => db.asUser(ids[who], fn) as Promise<T>;
const val = async <T = unknown>(who: string, sql: string, params: unknown[] = []) =>
  db.asUser(ids[who], async (q) => (await q.one<{ v: T }>(sql, params))?.v as T);

beforeAll(async () => {
  ({ db, pool } = await freshDatabase("phoenix_acceptance"));
  ids.root = await createSuperAdmin(db);
  ids.admin = await createUser(ids.root, { email: "admin@phoenix.test", full_name: "Ops Admin", role: "admin" });
  ids.manager = await createUser(ids.root, { email: "manager@phoenix.test", full_name: "Team Manager", role: "sales_manager" });

  // Product & plan, created by an admin through RLS (no hard-coded prices).
  await as("admin")(async (q) => {
    ids.product = (await q.one<{ id: string }>(
      `insert into products (slug, name, category) values ('test-pos', 'نظام POS تجريبي', 'pos') returning id`,
    ))!.id;
    ids.plan = (await q.one<{ id: string }>(
      `insert into product_plans (product_id, name, monthly_price, yearly_price, setup_fee) values ($1, 'أساسية', 100000, 1000000, 0) returning id`,
      [ids.product],
    ))!.id;
  });
});

afterAll(async () => {
  await pool?.end();
});

describe("1–2 · Admin creates promoters with individual commission contracts", () => {
  it("admin creates promoter A (20% first sale, 15% renewal) and B (fixed 50,000, 20% renewal)", async () => {
    ids.repA = await createUser(ids.admin, {
      username: "rep.a", full_name: "Promoter A", role: "sales_rep", phone: "07700000001", manager_id: ids.manager,
      contract: { first_sale_type: "percent", first_sale_value: 20, renewal_percent: 15, effective_from: "2026-01-01" },
    });
    ids.repB = await createUser(ids.admin, {
      username: "rep.b", full_name: "Promoter B", role: "sales_rep", phone: "07700000002",
      contract: { first_sale_type: "fixed", first_sale_value: 50000, renewal_percent: 20, effective_from: "2026-01-01" },
    });
    const contracts = await db.asUser(ids.admin, (q) =>
      q.query<{ promoter_id: string; first_sale_type: string; first_sale_value: string; renewal_percent: string }>(
        "select promoter_id, first_sale_type, first_sale_value, renewal_percent from promoter_contracts order by renewal_percent",
      ),
    );
    expect(contracts).toHaveLength(2);
    expect(contracts[0]).toMatchObject({ promoter_id: ids.repA, first_sale_type: "percent", first_sale_value: "20.00", renewal_percent: "15.00" });
    expect(contracts[1]).toMatchObject({ promoter_id: ids.repB, first_sale_type: "fixed", first_sale_value: "50000.00", renewal_percent: "20.00" });
  });

  it("a normal admin cannot create another admin; promoters and customers cannot create users", async () => {
    await expectDenied(createUser(ids.admin, { email: "x@phoenix.test", full_name: "Sneaky", role: "admin" }));
    await expectDenied(createUser(ids.repA, { email: "y@phoenix.test", full_name: "Sneaky", role: "sales_rep" }));
  });
});

describe("3–5 · Promoter isolation", () => {
  it("promoter A registers a new project", async () => {
    ids.projectA = (await val<string>("repA", "select app.rep_create_project($1::jsonb) as v", [JSON.stringify({
      project_name: "مطعم الريف", owner_name: "أبو علي", phone: "07801111111", whatsapp: "07801111111",
      governorate: "بغداد", city: "الكرادة", activity_type: "مطعم", product_id: ids.product, plan_id: ids.plan,
      agreed_price: 100000, billing_cycle: "monthly", status: "agreed",
    })]))!;
    ids.projectB = (await val<string>("repB", "select app.rep_create_project($1::jsonb) as v", [JSON.stringify({
      project_name: "صالون النخبة", owner_name: "سارة", phone: "07802222222", governorate: "البصرة", city: "العشار",
      activity_type: "صالون", product_id: ids.product, plan_id: ids.plan, agreed_price: 120000, status: "interested",
    })]))!;
    const mine = await db.asUser(ids.repA, (q) => q.query("select id from projects"));
    expect(mine.map((r) => r.id)).toEqual([ids.projectA]);
  });

  it("promoter B cannot see or edit promoter A's project or customer — even via direct SQL", async () => {
    const seen = await db.asUser(ids.repB, (q) => q.query("select id from projects where id = $1", [ids.projectA]));
    expect(seen).toHaveLength(0);
    const customers = await db.asUser(ids.repB, (q) => q.query("select full_name from customers"));
    expect(customers.map((c) => c.full_name)).toEqual(["سارة"]);
    const updated = await db.asUser(ids.repB, (q) => q.query("update projects set notes = 'hacked' where id = $1 returning id", [ids.projectA]));
    expect(updated).toHaveLength(0);
    const summary = db.asUser(ids.repB, (q) => q.one("select app.promoter_summary($1)", [ids.repA]));
    await expectDenied(summary);
  });

  it("the team manager sees their team member's project", async () => {
    const seen = await db.asUser(ids.manager, (q) => q.query("select id from projects"));
    expect(seen.map((r) => r.id)).toEqual([ids.projectA]);
  });

  it("promoter cannot change commissions, contracts, roles or activate subscriptions", async () => {
    await expectDenied(db.asUser(ids.repA, (q) => q.query("update promoter_contracts set renewal_percent = 90")));
    await expectDenied(db.asUser(ids.repA, (q) => q.query(
      "select app.set_promoter_contract($1, 'percent', 90, 90)", [ids.repA])));
    await expectDenied(db.asUser(ids.repA, (q) => q.query(
      "insert into commission_transactions (promoter_id, kind, amount) values ($1, 'adjustment', 1000000)", [ids.repA])));
    await expectDenied(db.asUser(ids.repA, (q) => q.query("update users set role = 'super_admin' where id = $1", [ids.repA])));
    await expectDenied(db.asUser(ids.repA, (q) => q.query("update projects set status = 'active' where id = $1", [ids.projectA])));
    await expectDenied(db.asUser(ids.repA, (q) => q.query("select app.approve_project($1, current_date)", [ids.projectA])));
    await expectDenied(db.asUser(ids.repA, (q) => q.query("select password_hash from users")));
  });
});

describe("6–9 · Approval, payment, ledger and commissions", () => {
  it("admin approves the project → pending subscription + initial invoice", async () => {
    ids.subA = (await val<string>("admin", "select app.approve_project($1, current_date) as v", [ids.projectA]))!;
    const sub = await db.asUser(ids.admin, (q) => q.one("select status, price, end_date - start_date as days from subscriptions where id = $1", [ids.subA]));
    expect(sub).toMatchObject({ status: "pending", price: "100000.00" });
    const status = await val("repA", "select status as v from projects where id = $1", [ids.projectA]);
    expect(status).toBe("activation_pending");
  });

  it("recording a payment creates an immutable payment, a ledger entry and activates the subscription", async () => {
    const invoice = await val<string>("admin", "select id as v from invoices where subscription_id = $1 and kind = 'initial'", [ids.subA]);
    ids.payA1 = (await val<string>("admin", "select app.record_payment($1, 'cash') as v", [invoice]))!;
    const ledger = await db.asUser(ids.admin, (q) => q.query("select entry_type, cash_effect, profit_effect from ledger_entries order by seq"));
    expect(ledger).toEqual([
      { entry_type: "payment_received", cash_effect: "100000.00", profit_effect: "100000.00" },
      { entry_type: "commission_accrued", cash_effect: "0.00", profit_effect: "-20000.00" },
    ]);
    expect(await val("admin", "select status as v from subscriptions where id = $1", [ids.subA])).toBe("active");
    await expectDenied(db.asSystem((q) => q.query("update payments set amount = 1 where id = $1", [ids.payA1])));
    await expectDenied(db.asSystem((q) => q.query("delete from ledger_entries")));
  });

  it("first-sale commission follows the promoter's own contract (A: 20%, B: fixed 50,000)", async () => {
    const a = await db.asUser(ids.repA, (q) => q.query("select kind, amount, rate_type, rate_value from commission_transactions"));
    expect(a).toEqual([{ kind: "first_sale", amount: "20000.00", rate_type: "percent", rate_value: "20.00" }]);

    ids.subB = (await val<string>("admin", "select app.approve_project($1, current_date) as v", [ids.projectB]))!;
    const invB = await val<string>("admin", "select id as v from invoices where subscription_id = $1", [ids.subB]);
    await val("admin", "select app.record_payment($1, 'zaincash') as v", [invB]);
    const b = await db.asUser(ids.repB, (q) => q.query("select kind, amount, rate_type from commission_transactions"));
    expect(b).toEqual([{ kind: "first_sale", amount: "50000.00", rate_type: "fixed" }]);
  });

  it("renewal commission is created automatically, exactly once per qualifying renewal", async () => {
    const endBefore = await val<string>("admin", "select end_date::text as v from subscriptions where id = $1", [ids.subA]);
    ids.payA2 = (await val<string>("admin", "select app.renew_subscription($1, 'cash') as v", [ids.subA]))!;
    const renewals = await db.asUser(ids.repA, (q) =>
      q.query("select amount, rate_value from commission_transactions where kind = 'renewal'"));
    expect(renewals).toEqual([{ amount: "15000.00", rate_value: "15.00" }]);

    // Paying the same invoice again is impossible…
    const inv = await val<string>("admin", "select invoice_id as v from payments where id = $1", [ids.payA2]);
    await expect(db.asUser(ids.admin, (q) => q.query("select app.record_payment($1, 'cash')", [inv]))).rejects.toThrow(/not open/);
    // …and even a privileged duplicate insert is rejected by the database.
    await expect(db.asSystem((q) => q.query(
      `insert into commission_transactions (promoter_id, subscription_id, payment_id, kind, amount)
       select promoter_id, subscription_id, payment_id, 'renewal', amount from commission_transactions where payment_id = $1`, [ids.payA2],
    ))).rejects.toThrow(/duplicate key/);

    // 11 · end date moves forward by one billing period
    const endAfter = await val<string>("admin", "select end_date::text as v from subscriptions where id = $1", [ids.subA]);
    const expected = await val<string>("admin", "select ((($1::date + 1) + interval '1 month')::date - 1)::text as v", [endBefore]);
    expect(endAfter).toBe(expected);
  });
});

describe("10 · Contract changes never alter history", () => {
  it("a new rate applies to new renewals only", async () => {
    await expect(db.asUser(ids.admin, (q) => q.query(
      "select app.set_promoter_contract($1, 'percent', 20, 25, null, 0, current_date - 10)", [ids.repA],
    ))).rejects.toThrow(/past/);
    await val("admin", "select app.set_promoter_contract($1, 'percent', 20, 25, null, 0, current_date) as v", [ids.repA]);
    await val("admin", "select app.renew_subscription($1, 'cash') as v", [ids.subA]);
    const rows = await db.asUser(ids.repA, (q) => q.query(
      "select rate_value, amount from commission_transactions where kind = 'renewal' order by created_at"));
    expect(rows).toEqual([
      { rate_value: "15.00", amount: "15000.00" }, // historical — unchanged
      { rate_value: "25.00", amount: "25000.00" }, // new contract
    ]);
    const versions = await db.asUser(ids.repA, (q) => q.query(
      "select renewal_percent, effective_to is null as open from promoter_contracts order by effective_from"));
    expect(versions).toEqual([{ renewal_percent: "15.00", open: false }, { renewal_percent: "25.00", open: true }]);
  });
});

describe("12 · Renewal alerts", () => {
  it("creates admin and promoter alerts 7 days before expiry, idempotently", async () => {
    await db.asSystem((q) => q.query("update subscriptions set end_date = current_date + 7 where id = $1", [ids.subB]));
    const r1 = await db.asSystem((q) => q.one<{ r: { reminders: number } }>("select app.daily_maintenance() as r"));
    await db.asSystem((q) => q.one("select app.daily_maintenance()"));
    expect(r1!.r.reminders).toBeGreaterThanOrEqual(1);
    const adminAlerts = await db.asUser(ids.admin, (q) => q.query("select title from notifications where type = 'subscription.expiring'"));
    expect(adminAlerts).toHaveLength(1);
    const repAlerts = await db.asUser(ids.repB, (q) => q.query("select title from notifications where type = 'subscription.expiring'"));
    expect(repAlerts).toHaveLength(1);
    const leaked = await db.asUser(ids.repA, (q) => q.query("select 1 from notifications where type = 'subscription.expiring'"));
    expect(leaked).toHaveLength(0);
  });

  it("expires subscriptions past their end date", async () => {
    await db.asSystem((q) => q.query("update subscriptions set start_date = current_date - 31, end_date = current_date - 1 where id = $1", [ids.subB]));
    await db.asSystem((q) => q.one("select app.daily_maintenance()"));
    expect(await val("admin", "select status as v from subscriptions where id = $1", [ids.subB])).toBe("expired");
  });

  it("anonymous visitors cannot trigger maintenance", async () => {
    await expectDenied(db.asPublic((q) => q.one("select app.daily_maintenance()")));
  });
});

describe("13–14 · Finance: collected vs receivables, net profit", () => {
  it("unpaid invoices are receivables, not collected revenue; net profit = collected − commissions − expenses", async () => {
    // a third deal, approved but unpaid
    const p3 = await val<string>("repA", "select app.rep_create_project($1::jsonb) as v", [JSON.stringify({
      project_name: "كافيه الورد", owner_name: "حسن", phone: "07803333333", governorate: "بغداد", city: "المنصور",
      product_id: ids.product, plan_id: ids.plan, agreed_price: 70000, status: "agreed",
    })]);
    await val("admin", "select app.approve_project($1, current_date) as v", [p3]);
    await val("admin", "select app.record_expense('hosting', 'Railway', 30000) as v");

    const s = await val<Record<string, number | boolean>>("admin", "select app.financial_summary(current_date - 30, current_date) as v");
    // collected: 100k (A first) + 120k (B first) + 100k + 100k (A renewals) = 420k
    expect(Number(s.collected_revenue)).toBe(420000);
    expect(Number(s.receivables)).toBe(70000);
    // commissions: 20k + 50k + 15k + 25k = 110k
    expect(Number(s.commissions_accrued)).toBe(110000);
    expect(Number(s.expenses)).toBe(30000);
    expect(Number(s.net_profit)).toBe(420000 - 110000 - 30000);
    expect(s.ledger_intact).toBe(true);
    await expectDenied(db.asUser(ids.repA, (q) => q.one("select app.financial_summary(current_date - 30, current_date)")));
  });

  it("reversing a payment cancels its unpaid commission and keeps the ledger balanced and intact", async () => {
    await val("root", "select app.reverse_payment($1, 'دفعة مكررة بالخطأ') as v", [ids.payA2]);
    const c = await val("repA", "select status as v from commission_transactions where payment_id = $1", [ids.payA2]);
    expect(c).toBe("cancelled");
    const s = await val<Record<string, number | boolean>>("admin", "select app.financial_summary(current_date - 30, current_date) as v");
    expect(Number(s.collected_revenue)).toBe(320000);
    expect(Number(s.net_profit)).toBe(320000 - 95000 - 30000);
    expect(s.ledger_intact).toBe(true);
    await expectDenied(db.asUser(ids.admin, (q) => q.one("select app.reverse_payment($1, 'admin is not allowed')", [ids.payA1])));
  });

  it("approved commissions are paid out once; the promoter sees the payout", async () => {
    const pending = await db.asUser(ids.admin, (q) => q.query<{ id: string }>(
      "select id from commission_transactions where promoter_id = $1 and status = 'pending'", [ids.repA]));
    await val("admin", "select app.approve_commissions($1::uuid[]) as v", [pending.map((r) => r.id)]);
    await val("admin", "select app.record_payout($1, $2::uuid[], 'cash') as v", [ids.repA, pending.map((r) => r.id)]);
    const sum = await val<Record<string, string>>("repA", "select app.promoter_summary($1) as v", [ids.repA]);
    expect(Number(sum.commission_paid)).toBe(45000); // 20k first sale + 25k renewal
    await expect(db.asUser(ids.admin, (q) => q.query("select app.record_payout($1, $2::uuid[], 'cash')", [ids.repA, pending.map((r) => r.id)])))
      .rejects.toThrow(/approved, unpaid/);
  });
});

describe("15 · Customer portal isolation", () => {
  it("a customer sees only their own project, subscription and invoices", async () => {
    const customerA = await val<string>("admin", "select customer_id as v from projects where id = $1", [ids.projectA]);
    ids.custUser = await createUser(ids.admin, { email: "abu.ali@phoenix.test", full_name: "أبو علي", role: "customer", customer_id: customerA });
    const projects = await db.asUser(ids.custUser, (q) => q.query("select id from projects"));
    expect(projects.map((p) => p.id)).toEqual([ids.projectA]);
    const subs = await db.asUser(ids.custUser, (q) => q.query("select id from subscriptions"));
    expect(subs.map((s) => s.id)).toEqual([ids.subA]);
    const others = await db.asUser(ids.custUser, (q) => q.query("select 1 from customers where id <> $1", [customerA]));
    expect(others).toHaveLength(0);
    const commissions = await db.asUser(ids.custUser, (q) => q.query("select 1 from commission_transactions"));
    expect(commissions).toHaveLength(0);
    const promoters = await db.asUser(ids.custUser, (q) => q.query("select 1 from promoters"));
    expect(promoters).toHaveLength(0);
  });
});

describe("18 · No privileged access without the right role", () => {
  it("anonymous visitors can read the active catalogue and submit a lead, nothing else", async () => {
    await db.asSystem((q) => q.query("insert into products (slug, name, status) values ('hidden-product', 'منتج مؤرشف', 'archived')"));
    const products = await db.asPublic((q) => q.query<{ name: string }>("select name from products"));
    const active = await db.asSystem((q) => q.query("select name from products where status = 'active' and deleted_at is null"));
    expect(products.map((p) => p.name)).not.toContain("منتج مؤرشف");
    expect(products.length).toBeGreaterThan(0);
    expect(products).toHaveLength(active.length);
    const leadId = await db.asPublic((q) => q.one<{ id: string }>("select app.submit_lead($1::jsonb) as id",
      [JSON.stringify({ full_name: "زائر", phone: "07709999999", requested_service: "منيو إلكتروني" })]));
    expect(leadId?.id).toBeTruthy();
    expect(await db.asPublic((q) => q.query("select 1 from leads"))).toHaveLength(0);
    expect(await db.asPublic((q) => q.query("select 1 from customers"))).toHaveLength(0);
    expect(await db.asPublic((q) => q.query("select 1 from users"))).toHaveLength(0);
    await expectDenied(db.asPublic((q) => q.query("select app.ledger_append('adjustment', 1, 1, 'x', gen_random_uuid(), now(), 'x')")));
  });

  it("a deactivated user loses all access immediately", async () => {
    await val("admin", "select app.admin_set_user_active($1, false) as v", [ids.repB]);
    expect(await db.asUser(ids.repB, (q) => q.query("select 1 from projects"))).toHaveLength(0);
    expect(await db.asUser(ids.repB, (q) => q.query("select 1 from commission_transactions"))).toHaveLength(0);
  });

  it("tampering with the financial ledger is detected", async () => {
    expect(await val("root", "select app.ledger_verify() as v")).toBeNull();
    await db.asSystem(async (q) => {
      await q.query("alter table ledger_entries disable trigger ledger_immutable");
      await q.query("update ledger_entries set cash_effect = cash_effect + 1 where seq = 2");
      await q.query("alter table ledger_entries enable trigger ledger_immutable");
    });
    expect(Number(await val("root", "select app.ledger_verify() as v"))).toBe(2);
  });

  it("every important change is in the audit log", async () => {
    const n = await val<string>("root", "select count(*)::text as v from activity_logs where entity_type in ('payments', 'promoter_contracts', 'subscriptions')");
    expect(Number(n)).toBeGreaterThan(5);
  });
});
