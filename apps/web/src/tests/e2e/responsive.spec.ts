import { expect, test } from "@playwright/test";

const product = {
  id: "p-r34",
  created_at: "2026-05-20T17:00:00Z",
  name: "MINI GT Nissan Skyline GT-R R34 Bayside Blue",
  slug: "mini-gt-nissan-skyline-r34-bayside-blue",
  description: "Premium Skyline model",
  price: "1499.00",
  quantity_remaining: 8,
  condition: "Mint card",
  opening_parts_info: "Sealed body",
  seller_internal_tag: "APX-R34",
  is_featured: true,
  is_active: true,
  brand: { id: "b1", name: "MINI GT", slug: "mini-gt", is_active: true },
  scale: { id: "s1", name: "1:64", slug: "1-64", is_active: true },
  tags: [{ id: "t1", name: "R34", slug: "r34", is_active: true }],
  images: [{ id: "i1", url: "/assets/diecast-r34.png", alt_text: "R34", sort_order: 0 }]
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/products**", async (route) => {
    await route.fulfill({ json: { items: [product], total: 1 } });
  });
  await page.route("**/api/search**", async (route) => {
    await route.fulfill({ json: { items: [product], total: 1 } });
  });
  await page.route("**/api/catalog/brands", async (route) => {
    await route.fulfill({ json: [product.brand] });
  });
  await page.route("**/api/catalog/scales", async (route) => {
    await route.fulfill({ json: [product.scale] });
  });
  await page.route("**/api/catalog/tags", async (route) => {
    await route.fulfill({ json: product.tags });
  });
});

test("homepage renders core marketplace UI", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Diecast Reserve" })).toBeVisible();
  await expect(page.getByText("Featured Products")).toBeVisible();
  await expect(page.getByRole("link", { name: /seller/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /admin/i })).toHaveCount(0);
  await expect(page.getByLabel("Cart")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("search handles R34 queries", async ({ page }) => {
  await page.goto("/search?q=r-34");
  await expect(page.getByText("MINI GT Nissan Skyline GT-R R34")).toBeVisible();
  await expect(page.getByRole("combobox").filter({ hasText: "Tag" })).toHaveCount(0);
  await expect(page.getByPlaceholder("Max price")).toHaveCount(0);
  await expect(page.getByRole("combobox").filter({ hasText: "Newest" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("seller portal routes anonymous users to login", async ({ page }) => {
  await page.goto("/seller");
  await expect(page.getByRole("heading", { name: "Portal Login" })).toBeVisible();
});
