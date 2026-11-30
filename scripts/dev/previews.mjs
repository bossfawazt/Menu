import { chromium, devices } from "@playwright/test";
const base = "http://localhost:3000";
const out = process.argv[2] ?? "public/previews";
const browser = await chromium.launch();
// Mobile menu (real demo data)
const m = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 2 });
const mp = await m.newPage();
await mp.goto(`${base}/m/demo-cafe`, { waitUntil: "networkidle" });
await mp.screenshot({ path: `${out}/menu-mobile.png` });
await mp.getByRole("button", { name: /^لاتيه/ }).first().click();
await mp.waitForTimeout(600);
await mp.screenshot({ path: `${out}/menu-product.png` });
// Owner dashboard + KDS
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const p = await ctx.newPage();
await p.goto(`${base}/login`); await p.fill("#email", "demo@menusaas.local"); await p.fill("#password", "Demo-Pass-2026");
await p.click("button[type=submit]"); await p.waitForURL(/dashboard/);
await p.goto(`${base}/dashboard?period=30d`, { waitUntil: "networkidle" }); await p.waitForTimeout(800);
await p.screenshot({ path: `${out}/dashboard.png` });
await p.setViewportSize({ width: 1280, height: 800 });
await p.goto(`${base}/kds`, { waitUntil: "networkidle" }); await p.waitForTimeout(800);
await p.screenshot({ path: `${out}/kds.png` });
await browser.close();
console.log("previews saved");
