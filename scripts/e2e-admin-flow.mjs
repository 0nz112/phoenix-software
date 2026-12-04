import { chromium } from "playwright-core";
const BASE = "http://localhost:3100";
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, reducedMotion: "reduce" });
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push("pageerror " + e.message));
const step = (s) => console.log("•", s);
const phone = "0771" + String(Date.now()).slice(-7);

// 1. public lead
await p.goto(BASE + "/request", { waitUntil: "networkidle" });
await p.fill("#full_name", "زبون اختبار");
await p.fill("#business_name", "مطعم الاختبار");
await p.fill("#phone", phone);
await p.selectOption("#governorate", "بغداد");
await p.selectOption("#activity_type", { index: 1 });
await p.selectOption("#requested_service", { label: "نظام POS (تجريبي)" });
await p.fill("#description", "نحتاج نظام كاشير مع مخزون لفرعين");
await p.click("button[type=submit]");
await p.getByText("استلمنا طلبك بنجاح").waitFor({ timeout: 10000 });
step("public lead submitted");

// 2. admin login
await p.goto(BASE + "/login");
await p.fill('input[name="identifier"]', "super");
await p.fill('input[name="password"]', "Phoenix2026");
await p.click('button[type="submit"]');
await p.waitForURL("**/admin");
await p.goto(BASE + "/admin/leads?q=" + phone, { waitUntil: "networkidle" });
await p.getByRole("link", { name: "زبون اختبار" }).click();
await p.waitForURL("**/admin/leads/*");
step("lead opened");
// add note
await p.fill('textarea[name="note"]', "تم الاتصال وتحديد موعد زيارة");
await p.getByRole("button", { name: "إضافة" }).click();
await p.getByText("تم الاتصال وتحديد موعد زيارة").first().waitFor();
step("note added");
// convert
await p.getByRole("button", { name: "تحويل إلى مشروع" }).click();
await p.selectOption('select[name="promoter_id"]', { index: 1 });
await p.getByRole("dialog").getByRole("button", { name: "تحويل" }).click();
await p.waitForTimeout(3000); await p.screenshot({ path: "/tmp/shots/flow_convert.png" }); console.log(await p.getByRole("dialog").innerText().catch(()=>"no dialog")); await p.waitForURL("**/admin/projects/*", { timeout: 15000 });
step("converted to project: " + p.url());
// approve
await p.getByRole("button", { name: "اعتماد وإنشاء اشتراك" }).click();
await p.fill("#f-price", "75000"); await p.getByRole("dialog").getByRole("button", { name: "اعتماد" }).click();
await p.waitForTimeout(2500); console.log("dlg:", await p.getByRole("dialog").innerText().catch(()=>"none")); await p.screenshot({path:"/tmp/shots/flow_approve.png"}); await p.waitForURL("**/admin/subscriptions/*", { timeout: 15000 });
step("approved → subscription " + p.url());
await p.waitForLoadState("networkidle");
// pay initial invoice
await p.getByRole("button", { name: "تسجيل دفعة" }).first().click();
await p.getByRole("dialog").getByRole("button", { name: "تسجيل الدفعة" }).click();
await p.waitForTimeout(3000); await p.screenshot({path:"/tmp/shots/flow_pay.png"});
await p.waitForTimeout(1500);
await p.reload({ waitUntil: "networkidle" });
const status = await p.locator("text=نشط").first().isVisible();
const commission = await p.locator("text=بيع أول").first().isVisible().catch(() => false);
step(`active=${status} commission=${commission}`);
await p.screenshot({ path: "/tmp/shots/flow_sub.png", fullPage: true });
console.log(errs.length ? errs.join("\n") : "no page errors");
await b.close();
