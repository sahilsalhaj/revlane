import { beforeEach, describe, expect, it } from "vitest";

import { products } from "./fixtures/mock-data";
import { useCartStore } from "../stores/cart-store";

describe("cart store", () => {
  beforeEach(() => {
    useCartStore.getState().clear();
  });

  it("adds, updates, and removes persisted cart lines", () => {
    useCartStore.getState().add(products[0], 2);
    expect(Object.values(useCartStore.getState().items)[0].quantity).toBe(2);

    useCartStore.getState().setQuantity(products[0].id, 1);
    expect(Object.values(useCartStore.getState().items)[0].quantity).toBe(1);

    useCartStore.getState().remove(products[0].id);
    expect(Object.values(useCartStore.getState().items)).toHaveLength(0);
  });

  it("clamps quantities to available stock", () => {
    useCartStore.getState().add(products[0], 99);

    expect(useCartStore.getState().items[products[0].id].quantity).toBe(products[0].quantity_remaining);

    useCartStore.getState().setQuantity(products[0].id, 99);
    expect(useCartStore.getState().items[products[0].id].quantity).toBe(products[0].quantity_remaining);
  });

  it("ensures a product exists without incrementing an existing line", () => {
    useCartStore.getState().ensure(products[0]);
    useCartStore.getState().ensure(products[0]);
    expect(useCartStore.getState().items[products[0].id].quantity).toBe(1);

    useCartStore.getState().add(products[0], 2);
    useCartStore.getState().ensure(products[0]);
    expect(useCartStore.getState().items[products[0].id].quantity).toBe(3);
  });
});
