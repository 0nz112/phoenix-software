import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const BASE = process.env.BASE ?? "http://localhost:3100";
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, reducedMotion: "reduce", acceptDownloads: true });
const p = await ctx.newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto(BASE + "/login");
await p.fill('input[name="identifier"]', "super"); await p.fill('input[name="password"]', "Phoenix2026");
await p.click('button[type="submit"]'); await p.waitForURL("**/admin");
// expense
await p.goto(BASE + "/admin/finance/expenses", { waitUntil: "networkidle" });
await p.getByRole("button", { name: "مصروف جديد" }).click();
await p.selectOption("#f-category", "hosting");
await p.fill("#f-amount", "12000");
await p.fill("#f-description", "اشتراك سيرفر Railway");
await p.getByRole("dialog").getByRole("button", { name: "تسجيل" }).click();
await p.getByText("اشتراك سيرفر Railway").first().waitFor({ timeout: 10000 });
console.log("• expense recorded");
// approve commissions
await p.goto(BASE + "/admin/finance/commissions", { waitUntil: "networkidle" });
const approveBtn = p.getByRole("button", { name: "اعتماد المحدد" });
if (await approveBtn.count()) { await approveBtn.click(); await p.waitForTimeout(2000); console.log("• approved"); }
await p.reload({ waitUntil: "networkidle" });
const pay = p.getByRole("button", { name: "تسجيل الصرف" }).first();
if (await pay.count()) {
  await pay.click();
  await p.getByRole("dialog").getByRole("button", { name: "تأكيد الصرف" }).click();
  await p.waitForTimeout(2500);
  console.log("• payout recorded:", await p.getByText("PAY-").first().isVisible());
}
// excel
const r = await ctx.request.get(BASE + "/api/reports/payments?from=2026-01-01&to=2026-12-31");
const buf = await r.body();
writeFileSync("/tmp/payments.xlsx", buf);
console.log("• excel", r.status(), r.headers()["content-type"], buf.length, "bytes");
// ledger integrity
await p.goto(BASE + "/admin/finance/ledger", { waitUntil: "networkidle" });
console.log("• ledger intact:", await p.getByText("السلسلة سليمة").isVisible());
console.log(errs.length ? errs.join("\n") : "no page errors");
await b.close();
