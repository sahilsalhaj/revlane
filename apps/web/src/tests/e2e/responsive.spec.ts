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

const highLikedProduct = {
  ...product,
  id: "p-mazda",
  name: "Mazda RX7 with Han's Figure",
  slug: "mazda-rx7-with-han-s-figure",
  description: "Premium Mazda model",
  like_count: 28,
  is_featured: false,
  vehicle_brand: { id: "vb2", name: "Mazda", slug: "mazda", is_active: true },
  tags: [{ id: "t2", name: "Mazda", slug: "mazda", is_active: true }],
  images: [{ id: "i2", url: "/assets/diecast-kaido.png", alt_text: "Mazda RX7", sort_order: 0 }]
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/products**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.includes("/api/products/") && !url.pathname.endsWith("/api/products")) {
      await route.fulfill({ json: product });
      return;
    }
    await route.fulfill({ json: { items: [product, highLikedProduct], total: 2 } });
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

test("homepage renders core collector UI", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "REVLANE" })).toBeVisible();
  await expect(page.getByRole("link", { name: "REVLANE home" }).locator("img")).toHaveAttribute(
    "src",
    "/assets/revlane-logo.png"
  );
  await expect(page.getByRole("img", { name: "RevLane cinematic diecast collector scene" })).toHaveAttribute(
    "src",
    "/assets/revlane-hero.jpeg"
  );
  await expect(page.getByText("Featured Products")).toBeVisible();
  await expect(page.getByText("Featured drop")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Mazda RX7 with Han's Figure", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /seller/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /admin/i })).toHaveCount(0);
  await expect(page.getByLabel("Cart")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("favicon and app icons are wired for production", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="icon"][href="/favicon.ico"]')).toHaveCount(1);
  await expect(page.locator('link[rel="apple-touch-icon"][href="/apple-touch-icon.png"]')).toHaveCount(1);
  await expect(page.locator('link[rel="manifest"][href="/site.webmanifest"]')).toHaveCount(1);
});

test("mobile product gallery stays stable with many images", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const manyImageProduct = {
    ...product,
    images: Array.from({ length: 6 }, (_, index) => ({
      id: `i-${index}`,
      url: index % 2 === 0 ? "/assets/diecast-r34.png" : "/assets/diecast-kaido.png",
      alt_text: `Gallery image ${index + 1}`,
      sort_order: index
    }))
  };
  await page.route("**/api/products/**", async (route) => {
    await route.fulfill({ json: manyImageProduct });
  });

  await page.goto(`/products/${product.slug}`);
  await expect(page.getByRole("heading", { name: product.name })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add to Cart" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Gallery image/ })).toHaveCount(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("top search submits a trimmed query to the search route", async ({ page }) => {
  await page.goto("/");
  const searchInput = page.locator("#desktop-site-search:visible, #mobile-site-search:visible");
  await searchInput.fill("  R34  ");
  const responsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname.endsWith("/api/search") && url.searchParams.get("q") === "R34";
  });
  await searchInput.press("Enter");
  await responsePromise;
  await expect(page).toHaveURL(/\/search\?q=R34/);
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
  await page.getByPlaceholder("Any Vehicle Brand").fill("nis");
  await page.getByRole("option", { name: "Nissan" }).click();
  await expect(page.getByText("MINI GT Nissan Skyline GT-R R34")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

  await page.getByPlaceholder("Any Vehicle Brand").fill("unknown marque");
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

test("route changes start at top while browser back restores prior scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 420 });
  await page.goto("/search");
  await page.evaluate(() => {
    const spacer = document.createElement("div");
    spacer.id = "scroll-test-spacer";
    spacer.style.height = "1200px";
    document.body.appendChild(spacer);
  });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await page.getByRole("link", { name: /MINI GT Nissan Skyline/ }).first().click();
  await expect(page.getByRole("heading", { name: product.name })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  await page.goBack();
  await expect(page).toHaveURL(/\/search/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test("product WhatsApp CTA routes through cart without incrementing an existing quantity", async ({ page }) => {
  await page.goto(`/products/${product.slug}`);
  await page.getByRole("button", { name: "Add to Cart" }).click();
  await page.getByRole("button", { name: "Add to Cart" }).click();
  await page.getByRole("button", { name: "Checkout on WhatsApp" }).click();

  await expect(page).toHaveURL(/\/cart/);
  await expect(page.getByRole("heading", { name: "Cart" })).toBeVisible();
  await expect(page.locator("article").getByText("2", { exact: true })).toBeVisible();
});

test("customer profile dropdown logs out without clearing portal auth", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem(
      "revlane-auth-customer",
      JSON.stringify({
        state: {
          token: "customer-token",
          user: {
            id: "u1",
            email: "customer@example.com",
            full_name: "Sahil Customer",
            role: "customer",
            seller_status: "pending"
          }
        },
        version: 0
      })
    );
    localStorage.setItem(
      "revlane-auth-seller",
      JSON.stringify({
        state: {
          token: "seller-token",
          user: {
            id: "s1",
            email: "seller@example.com",
            full_name: "Seller",
            role: "seller",
            seller_status: "approved"
          }
        },
        version: 0
      })
    );
    localStorage.setItem("revlane-liked-products", JSON.stringify({ state: { liked: { "p-r34": true } }, version: 0 }));
  });
  await page.reload();

  await page.getByLabel("Profile").click();
  await expect(page.getByText("Sahil Customer")).toBeVisible();
  await expect(page.getByText("customer@example.com")).toBeVisible();
  await expect(page.getByText("Liked cars")).toBeVisible();
  await page.getByRole("button", { name: "Logout" }).click();

  const storage = await page.evaluate(() => ({
    customer: localStorage.getItem("revlane-auth-customer"),
    seller: localStorage.getItem("revlane-auth-seller")
  }));
  expect(storage.customer).toContain('"token":null');
  expect(storage.seller).toContain("seller-token");
});

test("seller portal routes anonymous users to login", async ({ page }) => {
  await page.goto("/seller");
  await expect(page.getByRole("heading", { name: "Seller Login" })).toBeVisible();
});

test("seller signup submits an application and shows pending state", async ({ page }) => {
  await page.route("**/api/auth/seller-signup", async (route) => {
    await route.fulfill({
      status: 201,
      json: {
        id: "seller-application",
        email: "garage@example.com",
        seller_status: "pending",
        message: "Seller application submitted. Approval is pending."
      }
    });
  });

  await page.goto("/login?role=seller");
  await page.getByRole("button", { name: "Signup" }).click();
  await page.getByLabel("Shop name").fill("Garage 164");
  await page.getByLabel("Email").fill("garage@example.com");
  await page.getByLabel("Password", { exact: true }).fill("SellerPass123");
  await page.getByLabel("Confirm password").fill("SellerPass123");
  await page.getByLabel("Phone number").fill("9876543210");
  await page.getByLabel("Location").fill("Mumbai");
  await page.getByRole("button", { name: "Submit Application" }).click();
  await expect(page.getByText("Seller application submitted")).toBeVisible();
  await expect(page.getByText("pending approval")).toBeVisible();
});

test("seller can create credentials, login pending, then enter portal after approval", async ({ page }) => {
  let sellerStatus: "pending" | "approved" = "pending";
  let signupPayload: Record<string, unknown> | null = null;

  await page.route("**/api/auth/seller-signup", async (route) => {
    signupPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 201,
      json: {
        id: "seller-application",
        email: "garage@example.com",
        seller_status: "pending",
        message: "Seller application submitted. Approval is pending."
      }
    });
  });
  await page.route("**/api/auth/login", async (route) => {
    await route.fulfill({ json: { access_token: "seller-token", token_type: "bearer" } });
  });
  await page.route("**/api/auth/me", async (route) => {
    await route.fulfill({
      json: {
        id: "seller-application",
        email: "garage@example.com",
        full_name: "Garage 164",
        role: "seller",
        seller_status: sellerStatus
      }
    });
  });
  await page.route("**/api/seller/products", async (route) => {
    await route.fulfill({ json: [] });
  });

  await page.goto("/login?role=seller");
  await page.getByRole("button", { name: "Signup" }).click();
  await page.getByLabel("Shop name").fill("Garage 164");
  await page.getByLabel("Email").fill("garage@example.com");
  await page.getByLabel("Password", { exact: true }).fill("SellerPass123");
  await page.getByLabel("Confirm password").fill("SellerPass123");
  await page.getByLabel("Phone number").fill("9876543210");
  await page.getByLabel("Location").fill("Mumbai");
  await page.getByRole("button", { name: "Submit Application" }).click();
  await expect(page.getByText("Seller application submitted")).toBeVisible();
  expect(signupPayload).toMatchObject({
    shop_name: "Garage 164",
    email: "garage@example.com",
    password: "SellerPass123",
    confirm_password: "SellerPass123",
    phone_number: "9876543210",
    location: "Mumbai"
  });

  await page.getByRole("button", { name: "Back to Login" }).click();
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByText("Your seller account is pending approval.")).toBeVisible();

  sellerStatus = "approved";
  await page.reload();
  await expect(page.getByRole("heading", { name: "Inventory Dashboard" })).toBeVisible();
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
