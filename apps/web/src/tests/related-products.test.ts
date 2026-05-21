import { describe, expect, it } from "vitest";

import { getRelatedProducts } from "../pages/ProductPage";
import { brands, products, scales, tags, vehicleBrands } from "./fixtures/mock-data";

describe("related products", () => {
  it("prioritizes vehicle brand, model family, tags, and scale over maker brand alone", () => {
    const source = {
      ...products[0],
      id: "nissan-r34-top-secret",
      name: "Nissan R34 Top Secret",
      slug: "nissan-r34-top-secret",
      brand: brands[2],
      vehicle_brand: vehicleBrands[0],
      scale: scales[0],
      tags: [tags[1]]
    };
    const r34 = {
      ...products[0],
      id: "nissan-r34-z-tune",
      name: "Nissan R34 Z Tune",
      slug: "nissan-r34-z-tune",
      brand: brands[3],
      vehicle_brand: vehicleBrands[0],
      scale: scales[0],
      tags: [tags[1]]
    };
    const r33 = {
      ...products[0],
      id: "skyline-r33",
      name: "Skyline GTR R33 Price Chiba 24H",
      slug: "skyline-gtr-r33-price-chiba-24h",
      brand: brands[2],
      vehicle_brand: vehicleBrands[0],
      scale: scales[0],
      tags: []
    };

    expect(getRelatedProducts(source, [source, r33, r34]).map((product) => product.id)[0]).toBe("nissan-r34-z-tune");
  });
});
