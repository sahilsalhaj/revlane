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
  like_count: 12,
  is_featured: true,
  is_active: true,
  brand: { id: "b1", name: "MINI GT", slug: "mini-gt", is_active: true },
  vehicle_brand: { id: "vb1", name: "Nissan", slug: "nissan", is_active: true },
  scale: { id: "s1", name: "1:64", slug: "1-64", is_active: true },
  tags: [{ id: "t1", name: "R34", slug: "r34", is_active: true }],
  images: [{ id: "i1", url: "/assets/diecast-r34.png", alt_text: "R34", sort_order: 0 }]
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/products**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.includes("/api/products/") && !url.pathname.endsWith("/api/products")) {
      await route.fulfill({ json: product });
      return;
    }
    await route.fulfill({ json: { items: [product], total: 1 } });
  });
  await page.route("**/api/search**", async (route) => {
    await route.fulfill({ json: { items: [product], total: 1 } });
  });
  await page.route("**/api/catalog/brands", async (route) => {
    await route.fulfill({ json: [product.brand] });
  });
  await page.route("**/api/catalog/vehicle-brands", async (route) => {
    await route.fulfill({
      json: [product.vehicle_brand, { id: "vb-other", name: "Other Brand", slug: "other-brand", is_active: true }]
    });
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
  await expect(page.getByRole("heading", { name: "RevLane" })).toBeVisible();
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

test("vehicle brand combobox filters without overflow", async ({ page }) => {
  await page.goto("/search");
  await page.getByPlaceholder("Vehicle Brand").fill("nis");
  await page.getByRole("option", { name: "Nissan" }).click();
  await expect(page.getByText("MINI GT Nissan Skyline GT-R R34")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

  await page.getByPlaceholder("Vehicle Brand").fill("unknown marque");
  await page.getByRole("option", { name: "Other Brand" }).click();
  await expect(page.getByText("No models matched those search and filter choices.")).toBeVisible();
});

test("product detail back button returns to browsing", async ({ page }) => {
  await page.goto("/search");
  await page.getByRole("link", { name: /MINI GT Nissan Skyline/ }).first().click();
  await expect(page.getByRole("heading", { name: product.name })).toBeVisible();
  await page.getByRole("button", { name: "Back to browsing" }).click();
  await expect(page).toHaveURL(/\/search/);
});

test("seller portal routes anonymous users to login", async ({ page }) => {
  await page.goto("/seller");
  await expect(page.getByRole("heading", { name: "Seller Login" })).toBeVisible();
});

test("portal auth does not inherit wrong namespace or role", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem(
      "revlane-auth-customer",
      JSON.stringify({
        state: {
          token: "customer-token",
          user: { id: "u1", email: "seller@example.com", full_name: "Seller", role: "seller", seller_status: "approved" }
        },
        version: 0
      })
    );
    localStorage.setItem(
      "revlane-auth-admin",
      JSON.stringify({
        state: {
          token: "wrong-role-token",
          user: { id: "u2", email: "seller@example.com", full_name: "Seller", role: "seller", seller_status: "approved" }
        },
        version: 0
      })
    );
  });

  await page.goto("/seller");
  await expect(page.getByRole("heading", { name: "Seller Login" })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Admin Login" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Admin Portal" })).toHaveCount(0);
});
