import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { FilterBar } from "../components/filter-bar";
import { ProductCard } from "../components/product-card";
import { Seo } from "../components/seo";
import { Skeleton } from "../components/ui/skeleton";
import { api } from "../lib/api";

export function SearchPage() {
  const [params] = useSearchParams();
  const query = params.get("q") ?? "";
  const [filters, setFilters] = useState({
    brand: params.get("brand") ?? "",
    scale: "",
    condition: "",
    tag: "",
    stock: "",
    maxPrice: ""
  });
  const productQuery = useQuery({
    queryKey: ["search", query],
    queryFn: () => (query ? api.search(query) : api.products())
  });
  const brandsQuery = useQuery({ queryKey: ["brands"], queryFn: api.brands });
  const scalesQuery = useQuery({ queryKey: ["scales"], queryFn: api.scales });
  const tagsQuery = useQuery({ queryKey: ["tags"], queryFn: api.tags });

  const filteredProducts = useMemo(() => {
    return (productQuery.data?.items ?? []).filter((product) => {
      if (filters.brand && product.brand.slug !== filters.brand) return false;
      if (filters.scale && product.scale.slug !== filters.scale) return false;
      if (filters.condition && product.condition !== filters.condition) return false;
      if (filters.tag && !product.tags.some((tag) => tag.slug === filters.tag)) return false;
      if (filters.stock === "true" && product.quantity_remaining <= 0) return false;
      if (filters.stock === "false" && product.quantity_remaining > 0) return false;
      if (filters.maxPrice && Number(product.price) > Number(filters.maxPrice)) return false;
      return true;
    });
  }, [filters, productQuery.data?.items]);

  return (
    <>
      <Seo
        title={query ? `Search ${query} | Diecast Reserve` : "Search Diecast Models | Diecast Reserve"}
        description="Search and filter premium diecast models by brand, scale, price, condition, stock, and tags."
      />
      <main className="container-pad space-y-6 py-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold">{query ? `Search: ${query}` : "All Products"}</h1>
          <p className="text-sm text-muted-foreground">
            Intelligent matching handles variants like r34, r 34, r-34, skyline r34, and 34.
          </p>
        </div>
        <FilterBar
          brands={brandsQuery.data ?? []}
          scales={scalesQuery.data ?? []}
          tags={tagsQuery.data ?? []}
          filters={filters}
          onChange={setFilters}
        />
        {productQuery.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <Skeleton key={item} className="h-80" />
            ))}
          </div>
        ) : filteredProducts.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">
            No models matched those search and filter choices.
          </div>
        )}
      </main>
    </>
  );
}
