import { chromium } from "playwright-core";
const BASE = "http://localhost:3100";
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" });
const who = process.argv[2] ?? "super";
const paths = process.argv.slice(3);
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push("pageerror " + e.message));
p.on("console", (m) => m.type() === "error" && errs.push("console " + m.text()));
await p.goto(BASE + "/login");
await p.fill('input[name="identifier"]', who);
await p.fill('input[name="password"]', "Phoenix2026");
await p.click('button[type="submit"]');
await p.waitForLoadState("networkidle");
console.log("after login:", p.url());
for (const path of paths) {
  const r = await p.goto(BASE + path, { waitUntil: "networkidle" });
  const h1 = await p.locator("h1").first().textContent().catch(() => "-");
  console.log(r.status(), path, "|", h1?.trim());
  if (process.env.SHOT) await p.screenshot({ path: `/tmp/shots/e2e${path.replace(/\//g, "_")}.png`, fullPage: true });
}
console.log(errs.length ? errs.join("\n") : "no console errors");
await b.close();
