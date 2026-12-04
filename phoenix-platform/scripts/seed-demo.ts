/**
 * DEMO DATA — development and testing only. Never run against production.
 *   npm run db:seed:demo
 * Every demo account uses the e-mail domain @demo.phoenix.local so it is easy to recognise.
 * All demo accounts share the password printed at the end.
 */
import { createPool, makeDb } from "../src/lib/db/core";
import { hashPassword } from "../src/lib/auth/password";

const DEMO_PASSWORD = "Phoenix2026";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  if (process.env.NODE_ENV === "production" && !process.argv.includes("--i-know-this-is-not-production")) {
    throw new Error("Refusing to seed demo data with NODE_ENV=production.");
  }
  const pool = createPool(url);
  const db = makeDb(pool);
  const hash = await hashPassword(DEMO_PASSWORD);

  const already = await db.asSystem((q) => q.one("select 1 from users where email = 'super@demo.phoenix.local'"));
  if (already) {
    console.log("Demo data already present.");
    await pool.end();
    return;
  }

  const root = await db.asSystem(async (q) =>
    (await q.one<{ id: string }>(
      `insert into users (email, username, password_hash, full_name, role) values ('super@demo.phoenix.local', 'super', $1, 'المدير العام (تجريبي)', 'super_admin') returning id`,
      [hash],
    ))!.id,
  );
  const create = (p: Record<string, unknown>) =>
    db.asUser(root, async (q) =>
      (await q.one<{ id: string }>("select app.admin_create_user($1::jsonb) as id", [
        JSON.stringify({ password_hash: hash, must_change_password: false, ...p }),
      ]))!.id,
    );

  await create({ email: "admin@demo.phoenix.local", username: "admin", full_name: "مدير العمليات (تجريبي)", role: "admin" });
  const manager = await create({ email: "manager@demo.phoenix.local", username: "manager", full_name: "مدير المبيعات (تجريبي)", role: "sales_manager", governorate: "بغداد" });
  const repA = await create({
    email: "rep1@demo.phoenix.local", username: "rep1", full_name: "علي المروّج (تجريبي)", role: "sales_rep", phone: "07700000001",
    manager_id: manager, governorate: "بغداد", city: "الكرادة",
    contract: { first_sale_type: "percent", first_sale_value: 20, renewal_percent: 15, effective_from: "2026-01-01" },
  });
  const repB = await create({
    email: "rep2@demo.phoenix.local", username: "rep2", full_name: "زينب المروّجة (تجريبي)", role: "sales_rep", phone: "07700000002",
    governorate: "البصرة", city: "العشار",
    contract: { first_sale_type: "fixed", first_sale_value: 50000, renewal_percent: 20, effective_from: "2026-01-01" },
  });

  const { product, plan } = await db.asUser(root, async (q) => {
    const product = (await q.one<{ id: string }>(
      `insert into products (slug, name, tagline, category, features) values
       ('demo-pos', 'نظام POS (تجريبي)', 'نقطة بيع سريعة للمحلات', 'pos', '["فواتير سريعة","إدارة مخزون","تقارير يومية"]') returning id`,
    ))!.id;
    const plan = (await q.one<{ id: string }>(
      `insert into product_plans (product_id, name, monthly_price, yearly_price, setup_fee, features)
       values ($1, 'الباقة الأساسية (تجريبي)', 75000, 750000, 0, '["مستخدم واحد","دعم فني"]') returning id`,
      [product],
    ))!.id;
    return { product, plan };
  });

  const projectA = await db.asUser(repA, async (q) =>
    (await q.one<{ id: string }>("select app.rep_create_project($1::jsonb) as id", [JSON.stringify({
      project_name: "مطعم الريف (تجريبي)", owner_name: "أبو علي", phone: "07801111111", whatsapp: "07801111111",
      governorate: "بغداد", city: "الكرادة", activity_type: "مطعم", product_id: product, plan_id: plan,
      agreed_price: 75000, billing_cycle: "monthly", status: "agreed", notes: "بيانات تجريبية",
    })]))!.id,
  );
  await db.asUser(repB, (q) => q.one("select app.rep_create_project($1::jsonb)", [JSON.stringify({
    project_name: "صالون النخبة (تجريبي)", owner_name: "سارة", phone: "07802222222", governorate: "البصرة", city: "العشار",
    activity_type: "صالون", product_id: product, plan_id: plan, agreed_price: 75000, status: "interested",
  })]));

  await db.asUser(root, async (q) => {
    const sub = (await q.one<{ id: string }>("select app.approve_project($1, current_date - 20) as id", [projectA]))!.id;
    const inv = (await q.one<{ id: string }>("select id from invoices where subscription_id = $1 and kind = 'initial'", [sub]))!.id;
    await q.query("select app.record_payment($1, 'cash', now(), 'DEMO')", [inv]);
    await q.query("select app.record_expense('hosting', 'استضافة Railway (تجريبي)', 25000)");
    const cust = (await q.one<{ id: string }>("select customer_id as id from projects where id = $1", [projectA]))!.id;
    await q.query("select app.admin_create_user($1::jsonb)", [JSON.stringify({
      email: "customer@demo.phoenix.local", username: "customer", full_name: "أبو علي (عميل تجريبي)", role: "customer",
      customer_id: cust, password_hash: hash, must_change_password: false,
    })]);
  });
  await db.asSystem((q) => q.one("select app.daily_maintenance()"));
  await pool.end();

  console.log(`\n✓ Demo data created. Password for every demo account: ${DEMO_PASSWORD}`);
  console.log("  super / admin / manager / rep1 / rep2 / customer  (username or <name>@demo.phoenix.local)\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
