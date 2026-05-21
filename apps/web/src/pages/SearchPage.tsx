import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { FilterBar } from "../components/filter-bar";
import { ProductCard } from "../components/product-card";
import { Seo } from "../components/seo";
import { Skeleton } from "../components/ui/skeleton";
import { Button } from "../components/ui/button";
import { api } from "../lib/api";

type SearchFilters = {
  brand: string;
  vehicle_brand: string;
  scale: string;
  stock: string;
  sort: "newest" | "price-asc" | "price-desc";
};

export function SearchPage() {
  const [params] = useSearchParams();
  const query = (params.get("q") ?? "").trim();
  const [filters, setFilters] = useState<SearchFilters>({
    brand: params.get("brand") ?? "",
    vehicle_brand: params.get("vehicle_brand") ?? "",
    scale: "",
    stock: "",
    sort: "newest"
  });
  const brandParam = params.get("brand") ?? "";
  const vehicleBrandParam = params.get("vehicle_brand") ?? "";

  useEffect(() => {
    setFilters((current) => ({
      ...current,
      brand: brandParam,
      vehicle_brand: vehicleBrandParam
    }));
  }, [brandParam, vehicleBrandParam]);
  const apiFilterParams = useMemo(() => {
    const next = new URLSearchParams();
    next.set("limit", "100");
    if (filters.brand) next.set("brand", filters.brand);
    if (filters.vehicle_brand) next.set("vehicle_brand", filters.vehicle_brand);
    if (filters.scale) next.set("scale", filters.scale);
    if (filters.stock) next.set("in_stock", filters.stock);
    return next.toString();
  }, [filters.brand, filters.scale, filters.stock, filters.vehicle_brand]);
  const productQuery = useQuery({
    queryKey: ["search", query, apiFilterParams],
    queryFn: () => (query ? api.search(query, `&${apiFilterParams}`) : api.products(`?${apiFilterParams}`))
  });
  const brandsQuery = useQuery({ queryKey: ["brands"], queryFn: api.brands });
  const vehicleBrandsQuery = useQuery({ queryKey: ["vehicle-brands"], queryFn: api.vehicleBrands });
  const scalesQuery = useQuery({ queryKey: ["scales"], queryFn: api.scales });

  const filteredProducts = useMemo(() => {
    const visibleProducts = (productQuery.data?.items ?? []).filter((product) => {
      if (filters.brand && product.brand.slug !== filters.brand) return false;
      if (filters.vehicle_brand && product.vehicle_brand.slug !== filters.vehicle_brand) return false;
      if (filters.scale && product.scale.slug !== filters.scale) return false;
      if (filters.stock === "true" && product.quantity_remaining <= 0) return false;
      if (filters.stock === "false" && product.quantity_remaining > 0) return false;
      return true;
    });

    return [...visibleProducts].sort((a, b) => {
      if (filters.sort === "newest") return Date.parse(b.created_at) - Date.parse(a.created_at);
      if (filters.sort === "price-asc") return Number(a.price) - Number(b.price);
      if (filters.sort === "price-desc") return Number(b.price) - Number(a.price);
      return 0;
    });
  }, [filters, productQuery.data?.items]);

  return (
    <>
      <Seo
        title={query ? `Search ${query} | RevLane` : "Search Diecast Models | RevLane"}
        description="Search and filter premium diecast models by brand, scale, stock, and collector-friendly sorting."
      />
      <main className="container-pad space-y-7 py-8 sm:py-10">
        <div className="flex flex-col gap-3 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-accent">Collector Inventory</p>
            <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">
              {query ? `Search: ${query}` : "All Products"}
            </h1>
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
              Browse verified collector listings with separate diecast and vehicle brand filters.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="sm">
              <Link to="/">Back to Home</Link>
            </Button>
            <p className="text-sm text-muted-foreground">{filteredProducts.length} listings</p>
          </div>
        </div>
        <FilterBar
          brands={brandsQuery.data ?? []}
          vehicleBrands={vehicleBrandsQuery.data ?? []}
          scales={scalesQuery.data ?? []}
          filters={filters}
          onChange={setFilters}
        />
        {query ? (
          <p className="text-sm leading-6 text-muted-foreground">
            Intelligent matching handles variants like r34, r 34, r-34, skyline r34, and 34.
          </p>
        ) : null}
        {productQuery.isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <Skeleton key={item} className="h-80" />
            ))}
          </div>
        ) : filteredProducts.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                imageLoading={index < 3 ? "eager" : "lazy"}
                imageFetchPriority={index === 0 ? "high" : "auto"}
              />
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
