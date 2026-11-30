import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { admin, createOwner, login, uid } from "./helpers";

test("paid plan request → invoice → platform owner records payment → plan active", async ({ browser, page }) => {
  const owner = await createOwner("free");
  await login(page, owner.email, owner.password);
  await page.goto("/dashboard/subscription");
  const starter = page.locator("div").filter({ has: page.getByText("البداية", { exact: true }) }).filter({ has: page.getByRole("button", { name: "اختيار" }) }).last();
  await starter.getByRole("button", { name: "اختيار" }).click();
  await page.getByRole("button", { name: "تأكيد" }).click();
  await expect(page.getByText(/بانتظار سداد الفاتورة/)).toBeVisible();
  const { data: inv } = await admin.from("invoices").select("number, total_minor").eq("org_id", owner.orgId).eq("status", "issued").single();
  expect(inv!.total_minor).toBe(4900 + 735);

  // Platform owner (granted via service role — never through the UI)
  const email = `padmin-${uid()}@test.menusaas.local`;
  const password = `Pw-${randomUUID()}`;
  const { data: u } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  await admin.from("platform_staff").insert({ user_id: u.user!.id, role: "platform_owner" });
  const ctx = await browser.newContext();
  const ap = await ctx.newPage();
  await login(ap, email, password);
  await ap.goto("/admin/invoices");
  const row = ap.getByRole("row").filter({ hasText: inv!.number });
  await row.getByRole("button", { name: "تسجيل دفعة يدوية" }).click();
  await ap.fill("#pr", `TRX-${uid()}`);
  await ap.getByRole("button", { name: "تأكيد" }).click();
  await expect(ap.getByRole("row").filter({ hasText: inv!.number })).toContainText("مدفوعة");
  await ctx.close();

  await page.reload();
  await expect(page.getByRole("heading", { name: /الباقة الحالية: البداية/ })).toBeVisible();
});

test("restaurant users get 404 on the admin panel", async ({ page }) => {
  const owner = await createOwner("free");
  await login(page, owner.email, owner.password);
  const res = await page.goto("/admin");
  expect(res?.status()).toBe(404);
});
