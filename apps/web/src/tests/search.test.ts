import { describe, expect, it } from "vitest";

import { products } from "./fixtures/mock-data";
import { normalizeQuery, searchProducts } from "../lib/search";

describe("search", () => {
  it("normalizes common R34 query variants", () => {
    expect(normalizeQuery("r34")).toBe("r34");
    expect(normalizeQuery("r 34")).toBe("r34");
    expect(normalizeQuery("r-34")).toBe("r34");
  });

  it("matches skyline r34 from partial collector queries", () => {
    expect(searchProducts("34", products)[0]?.slug).toContain("r34");
    expect(searchProducts("skyline r34", products)[0]?.slug).toContain("r34");
  });

  it("handles aliases, punctuation, casing, and partial typos", () => {
    for (const query of ["gtr", "gt-r", "MINI   gt!!", "r 34", "r-34"]) {
      expect(searchProducts(query, products)[0]?.slug).toContain("r34");
    }

    expect(searchProducts("kaido hous", products)[0]?.slug).toContain("kaido-house");
    expect(searchProducts("porche", products)[0]?.slug).toContain("porsche");
  });
});
