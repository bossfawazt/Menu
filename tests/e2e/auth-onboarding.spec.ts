import { expect, test } from "@playwright/test";
import { latestEmailLink, uid } from "./helpers";

test("signup → email verification → onboarding → dashboard", async ({ page }) => {
  const email = `signup-${uid()}@test.menusaas.local`;
  await page.goto("/signup");
  await page.fill("#fullName", "مالك تجريبي");
  await page.fill("#email", email);
  await page.fill("#password", "Strong-Pass-123");
  await page.click("button[type=submit]");
  await expect(page.getByTestId("check-email")).toBeVisible();

  // Unverified users cannot sign in
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", "Strong-Pass-123");
  await page.click("button[type=submit]");
  await expect(page.getByRole("alert")).toBeVisible();

  // Follow the real confirmation link delivered by the local SMTP sink (Mailpit)
  const link = await latestEmailLink(email);
  await page.goto(link);
  await page.waitForURL(/onboarding/);

  const slug = `ob-${uid()}`;
  await page.fill("#name", "مقهى السعادة");
  await page.getByRole("button", { name: "مقهى" }).click();
  await page.fill("#slug", slug);
  await expect(page.getByLabel("الرابط متاح")).toBeVisible();
  await page.getByRole("button", { name: "التالي" }).click();
  await page.fill("#city", "جدة");
  await page.fill("#phone", "+966511111111");
  await page.getByRole("button", { name: "التالي" }).click();
  await page.fill("#branch_name", "فرع التحلية");
  await page.getByRole("button", { name: "التالي" }).click();
  await page.getByRole("button", { name: /المجانية/ }).click();
  await page.getByRole("button", { name: "إنشاء المطعم" }).click();
  await page.waitForURL(/\/dashboard/);
  await expect(page.getByText("خطوات تشغيل المنيو")).toBeVisible();
  await expect(page.getByText(`/m/${slug}`).first()).toBeVisible();

  // Sign out and back in
  await page.goto("/dashboard");
  await page.getByRole("button", { name: email }).click();
  await page.getByRole("menuitem", { name: "تسجيل الخروج" }).click();
  await page.waitForURL(/login/);
});

test("protected routes redirect anonymous users to login", async ({ page }) => {
  for (const p of ["/dashboard", "/dashboard/products", "/kds", "/admin"]) {
    await page.goto(p);
    await expect(page).toHaveURL(/\/login\?next=/);
  }
});
