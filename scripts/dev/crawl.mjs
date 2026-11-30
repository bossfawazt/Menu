import { chromium } from "@playwright/test";
const base = "http://localhost:3000";
const browser = await chromium.launch();
async function session(email) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/login`);
  await page.fill("#email", email); await page.fill("#password", "Demo-Pass-2026");
  await page.click("button[type=submit]");
  await page.waitForURL(/dashboard|onboarding/, { timeout: 30000 });
  return { ctx, page };
}
async function visit(page, path) {
  const errors = [];
  const onErr = (e) => errors.push(`pageerror: ${e.message}`);
  const onCon = (m) => { if (m.type() === "error" && !/favicon|Failed to load resource.*404/.test(m.text())) errors.push(`console: ${m.text().slice(0, 200)}`); };
  page.on("pageerror", onErr); page.on("console", onCon);
  const res = await page.goto(base + path, { waitUntil: "networkidle", timeout: 45000 }).catch((e) => ({ status: () => `ERR ${e.message}` }));
  const status = res?.status?.();
  const boundary = await page.locator("text=حدث خطأ غير متوقع").count();
  page.off("pageerror", onErr); page.off("console", onCon);
  const bad = status !== 200 || boundary > 0 || errors.length;
  console.log(`${bad ? "✗" : "✓"} ${status} ${path}${boundary ? " [error boundary]" : ""}${errors.length ? "\n    " + errors.join("\n    ") : ""}`);
}
const owner = await session("demo@menusaas.local");
for (const p of ["/dashboard", "/dashboard?period=30d", "/dashboard/orders", "/dashboard/orders?tab=history", "/dashboard/menu", "/dashboard/categories",
  "/dashboard/products", "/dashboard/products/new", "/dashboard/modifiers", "/dashboard/branches", "/dashboard/branches/new", "/dashboard/tables", "/dashboard/qr",
  "/dashboard/qr/print", "/dashboard/staff", "/dashboard/reports", "/dashboard/reports?period=year&bucket=month", "/dashboard/customize", "/dashboard/subscription",
  "/dashboard/support", "/dashboard/settings", "/dashboard/notifications", "/kds"]) await visit(owner.page, p);
// dynamic pages
await owner.page.goto(`${base}/dashboard/products`); const prodHref = await owner.page.locator("a[href^='/dashboard/products/']:not([href$='new'])").first().getAttribute("href");
await visit(owner.page, prodHref);
await owner.page.goto(`${base}/dashboard/branches`); const brHref = await owner.page.locator("a[href^='/dashboard/branches/']:not([href$='new'])").first().getAttribute("href");
await visit(owner.page, brHref);
await owner.page.goto(`${base}/dashboard/orders?tab=history`); const ordHref = await owner.page.locator("a[href^='/dashboard/orders/']").first().getAttribute("href");
await visit(owner.page, ordHref);
const kitchen = await session("kitchen@menusaas.local");
for (const p of ["/dashboard", "/kds", "/dashboard/products", "/admin"]) await visit(kitchen.page, p);
const admin = await session("owner@menusaas.local");
for (const p of ["/admin", "/admin/restaurants", "/admin/users", "/admin/plans", "/admin/subscriptions", "/admin/payments", "/admin/invoices", "/admin/coupons",
  "/admin/reports", "/admin/support", "/admin/notifications", "/admin/audit", "/admin/settings"]) await visit(admin.page, p);
await admin.page.goto(`${base}/admin/restaurants`); const rHref = await admin.page.locator("a[href^='/admin/restaurants/']").first().getAttribute("href");
await visit(admin.page, rHref);
const anonCtx = await browser.newContext(); const anon = await anonCtx.newPage();
for (const p of ["/", "/privacy", "/terms", "/login", "/signup", "/forgot-password", "/m/demo-cafe", "/m/demo-cafe?lang=en", "/m/does-not-exist"]) await visit(anon, p);
await browser.close();
