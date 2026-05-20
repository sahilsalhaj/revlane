import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Gauge, Search } from "lucide-react";
import { Link } from "react-router-dom";

import { ProductCard } from "../components/product-card";
import { Seo } from "../components/seo";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Skeleton } from "../components/ui/skeleton";
import { api } from "../lib/api";

export function HomePage() {
  const productsQuery = useQuery({ queryKey: ["products"], queryFn: () => api.products() });
  const brandsQuery = useQuery({ queryKey: ["brands"], queryFn: api.brands });
  const featured = productsQuery.data?.items.filter((product) => product.is_featured) ?? [];
  const recentlyAdded = productsQuery.data?.items ?? [];

  return (
    <>
      <Seo
        title="Diecast Reserve | Premium Collector Marketplace"
        description="A premium marketplace for diecast collectors, sellers, and rare automotive miniatures."
      />
      <section className="border-b border-border">
        <div className="container-pad grid min-h-[620px] items-center gap-8 py-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="space-y-7">
            <Badge className="w-fit border-accent/40 text-accent">Collector-grade marketplace</Badge>
            <div className="space-y-4">
              <h1 className="max-w-3xl text-4xl font-semibold leading-tight text-foreground sm:text-5xl lg:text-6xl">
                Diecast Reserve
              </h1>
              <p className="max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                Rare scales, verified sellers, fast browsing, and a checkout flow built for collectors who already know what they are hunting.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/search?q=r34">
                  <Search className="h-4 w-4" />
                  Search R34
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/seller">
                  <Gauge className="h-4 w-4" />
                  Seller portal
                </Link>
              </Button>
            </div>
          </div>
          <div className="relative overflow-hidden rounded-lg border border-border bg-card shadow-soft">
            <img
              src="/assets/diecast-r34.png"
              alt="Premium blue diecast car"
              className="aspect-[4/3] h-full w-full object-cover"
              loading="eager"
            />
            <div className="absolute bottom-0 left-0 right-0 border-t border-white/10 bg-background/85 p-4 backdrop-blur">
              <p className="text-sm text-muted-foreground">Featured drop</p>
              <p className="font-semibold">MINI GT Nissan Skyline GT-R R34</p>
            </div>
          </div>
        </div>
      </section>

      <main className="container-pad space-y-12 py-10">
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold">Featured Products</h2>
              <p className="text-sm text-muted-foreground">Curated listings with strong collector demand.</p>
            </div>
            <Button asChild variant="ghost">
              <Link to="/search">
                View all
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          {productsQuery.isError ? (
            <div className="rounded-lg border border-border bg-card p-6 text-muted-foreground">
              Products could not be loaded. Confirm the API is running and refresh.
            </div>
          ) : productsQuery.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <Skeleton key={item} className="h-80" />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>

        <section className="grid gap-8 lg:grid-cols-[0.72fr_1.28fr]">
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold">Trending Brands</h2>
            <div className="flex flex-wrap gap-2">
              {(brandsQuery.data ?? []).map((brand) => (
                <Link key={brand.id} to={`/search?brand=${brand.slug}`}>
                  <Badge className="transition hover:border-accent hover:text-accent">{brand.name}</Badge>
                </Link>
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold">Recently Added</h2>
            <div className="grid gap-3">
              {recentlyAdded.slice(0, 4).map((product) => (
                <Link
                  to={`/products/${product.slug}`}
                  key={product.id}
                  className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-3 transition hover:border-accent/60"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{product.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {product.brand.name} / {product.scale.name}
                    </p>
                  </div>
                  <Badge>{product.quantity_remaining} left</Badge>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
