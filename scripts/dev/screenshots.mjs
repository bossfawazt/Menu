import { chromium } from "@playwright/test";
const base = "http://localhost:3000";
const out = process.argv[2] ?? "docs/screenshots";
const widths = { mobile: 390, tablet: 768, desktop: 1440 };
const heights = { mobile: 844, tablet: 1024, desktop: 900 };
const browser = await chromium.launch();
async function login(page, email) {
  await new Promise((r) => setTimeout(r, 7000)); // stay under the per-IP login rate limit
  await page.goto(`${base}/login`); await page.fill("#email", email); await page.fill("#password", "Demo-Pass-2026");
  await page.click("button[type=submit]"); await page.waitForURL(/dashboard/);
}
const pages = [
  ["landing", null, "/"],
  ["menu", null, "/m/demo-cafe"],
  ["dashboard", "demo@menusaas.local", "/dashboard?period=30d"],
  ["orders", "demo@menusaas.local", "/dashboard/orders"],
  ["products", "demo@menusaas.local", "/dashboard/products"],
  ["reports", "demo@menusaas.local", "/dashboard/reports?period=30d"],
  ["kds", "kitchen@menusaas.local", "/kds"],
  ["admin", "owner@menusaas.local", "/admin"],
];
for (const [size, w] of Object.entries(widths)) {
  const sessions = {};
  for (const [name, user, path] of pages) {
    const key = user ?? "anon";
    if (!sessions[key]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: heights[size] }, deviceScaleFactor: 2, isMobile: size === "mobile", hasTouch: size !== "desktop" });
      const page = await ctx.newPage();
      if (user) await login(page, user);
      sessions[key] = page;
    }
    const page = sessions[key];
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.screenshot({ path: `${out}/${name}-${size}.jpg`, type: "jpeg", quality: 78 });
    console.log(`${name}-${size}${overflow > 1 ? `  ⚠ horizontal overflow ${overflow}px` : ""}`);
  }
}
await browser.close();
