import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { ProductCard } from "../components/product-card";
import { products } from "./fixtures/mock-data";

describe("ProductCard image rendering", () => {
  it("renders a stable placeholder when a product has no image", () => {
    const queryClient = new QueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ProductCard product={{ ...products[0], images: [] }} />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText("No image")).toBeInTheDocument();
  });
});
