import { describe, expect, it } from "vitest";

import { products } from "./fixtures/mock-data";
import { getFeaturedProducts } from "../pages/HomePage";

describe("featured products", () => {
  it("prioritizes highest-liked products with a stable graceful fallback", () => {
    const [first, second] = products;
    const featured = getFeaturedProducts([
      { ...first, like_count: 1, is_featured: true, created_at: "2026-05-20T10:00:00Z" },
      { ...second, like_count: 8, is_featured: false, created_at: "2026-05-20T09:00:00Z" },
      { ...first, id: "fallback", slug: "fallback", like_count: 1, is_featured: false, created_at: "2026-05-20T11:00:00Z" }
    ]);

    expect(featured.map((product) => product.slug)).toEqual([second.slug, first.slug, "fallback"]);
  });
});
