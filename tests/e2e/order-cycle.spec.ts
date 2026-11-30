import path from "node:path";
import { expect, test } from "@playwright/test";
import { admin, createOwner, login } from "./helpers";

test("menu setup via UI → customer orders from table QR → realtime board → status → tracking", async ({ browser, page }) => {
  const owner = await createOwner("pro");
  await login(page, owner.email, owner.password);

  // Category
  await page.goto("/dashboard/categories");
  await page.getByRole("button", { name: "إضافة قسم" }).first().click();
  await page.fill("#c-name-ar", "المشروبات الباردة");
  await page.fill("#c-name-en", "Cold drinks");
  await page.getByRole("button", { name: "حفظ" }).click();
  await expect(page.getByText("المشروبات الباردة")).toBeVisible();

  // Modifier group
  await page.goto("/dashboard/modifiers");
  await page.getByRole("button", { name: "إضافة مجموعة" }).first().click();
  await page.fill("#g-name-ar", "الحجم");
  await page.getByPlaceholder("الاسم بالعربية").first().fill("صغير");
  await page.getByRole("button", { name: "إضافة خيار" }).click();
  await page.getByPlaceholder("الاسم بالعربية").nth(1).fill("كبير");
  await page.getByLabel("سعر إضافي").nth(1).fill("6");
  await page.getByRole("button", { name: "حفظ" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "كبير" })).toContainText("6");

  // Product with image upload (compressed client-side, stored in Supabase Storage)
  await page.goto("/dashboard/products/new");
  await page.fill("#name_ar", "آيس لاتيه");
  await page.fill("#price", "12");
  await page.locator('input[type=file]').setInputFiles(path.join(process.cwd(), "scripts/dev/assets/latte.jpg"));
  await expect(page.locator('button[aria-label="صورة المنتج"] img')).toBeVisible({ timeout: 20_000 });
  await page.getByText("الحجم").first().click();
  await page.getByRole("button", { name: "حفظ" }).click();
  await page.waitForURL(/\/dashboard\/products$/);
  await expect(page.getByText("آيس لاتيه")).toBeVisible();
  const { data: product } = await admin.from("products").select("image_path").eq("org_id", owner.orgId).single();
  expect(product!.image_path).toMatch(new RegExp(`^${owner.orgId}/products/.+\\.webp$`));

  // Table + QR
  await page.goto("/dashboard/tables");
  await page.getByRole("button", { name: "إضافة طاولة" }).first().click();
  await page.fill("#t-label", "7");
  await page.getByRole("button", { name: "إنشاء" }).click();
  await expect(page.locator('input[aria-label="اسم/رقم الطاولة"]')).toHaveValue("7");
  await page.goto("/dashboard/qr");
  await expect(page.getByText("طاولة 7")).toBeVisible();
  const { data: qr } = await admin.from("qr_codes").select("token").eq("org_id", owner.orgId).eq("kind", "table").single();

  // Owner keeps the live orders board open
  await page.goto("/dashboard/orders");
  await expect(page.getByText("مباشر")).toBeVisible();

  // Customer scans the table QR on a phone
  const customerCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const customer = await customerCtx.newPage();
  await customer.goto(`/q/${qr!.token}`);
  await expect(customer).toHaveURL(/\/m\/.+\?b=.+&t=/);
  await expect(customer.getByText(/الطاولة 7/)).toBeVisible();
  await customer.getByRole("button", { name: /^آيس لاتيه/ }).first().click();
  // required size not chosen yet -> select large
  await customer.getByLabel("كبير").check();
  await customer.getByTestId("add-to-cart").click();
  await customer.getByTestId("cart-bar").click();
  await customer.fill("#cust-name", "عميل الطاولة");
  await customer.getByTestId("place-order").click();
  await customer.waitForURL(/\/order\//);
  const orderNumber = (await customer.getByTestId("order-number").textContent())!.trim();
  await expect(customer.getByTestId("order-status")).toHaveText("تم الاستلام");

  // Order appears on the owner's board without reload (Realtime)
  const card = page.locator("div", { hasText: orderNumber }).filter({ has: page.getByRole("button", { name: "قبول" }) }).last();
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("طاولة 7").first()).toBeVisible();

  // Server-computed total: 12 + 6 = 18 SAR
  const { data: order } = await admin.from("orders").select("total_minor, table_label, order_type").eq("org_id", owner.orgId).single();
  expect(order).toMatchObject({ total_minor: 1800, table_label: "7", order_type: "dine_in" });

  await card.getByRole("button", { name: "قبول" }).click();
  await page.getByRole("button", { name: "بدء التحضير" }).first().click();
  await page.getByRole("button", { name: "جاهز" }).first().click();

  // Customer tracking page picks up the new status (polling)
  await expect(customer.getByTestId("order-status")).toHaveText("طلبك جاهز وسيصلك قريباً!", { timeout: 20_000 });
  await customerCtx.close();
});
