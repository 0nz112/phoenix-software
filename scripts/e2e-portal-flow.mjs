// Customer portal + support flow: customer opens ticket and requests renewal; staff replies; customer sees reply.
import { chromium } from "playwright-core";
const BASE = process.env.BASE ?? "http://localhost:3100";
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" });
const errs = [];
async function login(user, path) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE + "/login");
  await p.fill('input[name="identifier"]', user); await p.fill('input[name="password"]', "Phoenix2026");
  await p.click('button[type="submit"]'); await p.waitForURL("**" + path);
  return p;
}
const subject = "مشكلة طباعة الفاتورة " + (Date.now() % 10000);
const c = await login("customer", "/portal");
console.log("• portal home cards:", await c.locator("article").count());
const renew = c.getByRole("button", { name: "طلب تجديد" }).first();
if (await renew.count()) {
  await renew.click(); await c.getByRole("button", { name: "إرسال الطلب" }).click();
  await c.getByText("تم إرسال طلب التجديد").first().waitFor({ timeout: 8000 }); console.log("• renewal requested");
} else console.log("• renewal already pending or n/a");
await c.goto(BASE + "/portal/invoices"); console.log("• invoices page:", await c.getByRole("heading", { name: "الفواتير والإيصالات" }).isVisible());
await c.goto(BASE + "/portal/tickets/new");
await c.selectOption("#f-type", "support");
await c.fill("#f-subject", subject); await c.fill("#f-description", "الطابعة لا تطبع الفاتورة بعد التحديث");
await c.getByRole("button", { name: "إرسال الطلب" }).click();
await c.waitForURL(/\/portal\/tickets\/[0-9a-f-]{36}/, { timeout: 15000 });
const tid = c.url().split("/").pop(); console.log("• ticket created", tid);

const s = await login("super", "/admin");
await s.goto(BASE + "/admin/tickets"); console.log("• admin list shows ticket:", await s.getByText(subject).isVisible());
await s.goto(BASE + "/admin/tickets/" + tid);
await s.fill('textarea[name="body"]', "ملاحظة داخلية: تحقق من التعريف"); await s.check('input[name="is_internal"]');
await s.getByRole("button", { name: "إرسال", exact: true }).click(); await s.getByText("ملاحظة داخلية: تحقق").first().waitFor({ timeout: 8000 });
await s.fill('textarea[name="body"]', "يرجى إعادة تشغيل الطابعة ثم المحاولة"); await s.uncheck('input[name="is_internal"]').catch(() => {});
await s.getByRole("button", { name: "إرسال", exact: true }).click(); await s.getByText("يرجى إعادة تشغيل الطابعة").first().waitFor({ timeout: 8000 });
await s.screenshot({ path: "/tmp/shots/admin_ticket.png", fullPage: true });

await c.reload();
console.log("• customer sees staff reply:", await c.getByText("يرجى إعادة تشغيل الطابعة").isVisible());
console.log("• customer does NOT see internal note:", !(await c.getByText("ملاحظة داخلية: تحقق").count()));
console.log("• status shown:", await c.locator("header, h1").first().textContent().catch(() => ""));
await c.screenshot({ path: "/tmp/shots/portal_ticket.png", fullPage: true });
await c.goto(BASE + "/admin/tickets"); console.log("• customer blocked from admin:", !c.url().includes("/admin/tickets"));
console.log(errs.length ? errs.join("\n") : "no page errors");
await b.close();
