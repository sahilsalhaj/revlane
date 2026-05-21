import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, MessageCircle, ShoppingBag } from "lucide-react";
import { useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { ProductCard } from "../components/product-card";
import { ProductLikeButton } from "../components/product-like-button";
import { Seo } from "../components/seo";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Skeleton } from "../components/ui/skeleton";
import { api, imageUrl } from "../lib/api";
import type { Product } from "../lib/types";
import { formatMoney } from "../lib/utils";
import { useCartStore } from "../stores/cart-store";

const RELATED_STOPWORDS = new Set([
  "and",
  "the",
  "with",
  "model",
  "diecast",
  "premium",
  "collector",
  "inno64",
  "mini",
  "gt",
  "tarmac",
  "works",
  "maisto",
  "timemicro",
  "ignition",
  "kaido",
  "house"
]);

function tokensForProduct(product: Product): Set<string> {
  const raw = [
    product.name,
    product.slug,
    product.description,
    product.vehicle_brand.name,
    product.scale.name,
    ...product.tags.map((tag) => tag.name)
  ].join(" ");
  return new Set(
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .split(/\s+/)
      .filter((token) => token.length >= 2 && !RELATED_STOPWORDS.has(token))
  );
}

function fuzzyTokenScore(left: Set<string>, right: Set<string>) {
  let score = 0;
  left.forEach((token) => {
    right.forEach((candidate) => {
      if (token.length >= 3 && candidate.length >= 3 && token !== candidate) {
        if (token.includes(candidate) || candidate.includes(token)) score += 2;
        else if (token.slice(0, 3) === candidate.slice(0, 3)) score += 1;
      }
    });
  });
  return Math.min(score, 10);
}

function relatedScore(product: Product, candidate: Product) {
  const productTokens = tokensForProduct(product);
  const candidateTokens = tokensForProduct(candidate);
  const sharedTokens = [...productTokens].filter((token) => candidateTokens.has(token));
  const sharedTags = product.tags.filter((tag) => candidate.tags.some((candidateTag) => candidateTag.slug === tag.slug));
  const modelTokens = sharedTokens.filter((token) => /\d/.test(token) || token.length >= 4);

  return (
    (candidate.vehicle_brand.slug === product.vehicle_brand.slug ? 80 : 0) +
    modelTokens.length * 24 +
    sharedTags.length * 16 +
    (candidate.scale.slug === product.scale.slug ? 14 : 0) +
    sharedTokens.length * 5 +
    fuzzyTokenScore(productTokens, candidateTokens) +
    (candidate.brand.slug === product.brand.slug ? 4 : 0) +
    candidate.like_count * 0.05
  );
}

export function getRelatedProducts(product: Product, products: Product[], limit = 3) {
  return products
    .filter((item) => item.id !== product.id)
    .map((item) => ({ item, score: relatedScore(product, item) }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => {
      const scoreDelta = right.score - left.score;
      if (scoreDelta !== 0) return scoreDelta;
      return Date.parse(right.item.created_at) - Date.parse(left.item.created_at);
    })
    .slice(0, limit)
    .map(({ item }) => item);
}

export function ProductPage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const add = useCartStore((state) => state.add);
  const ensure = useCartStore((state) => state.ensure);
  const [activeImage, setActiveImage] = useState(0);
  const [justAdded, setJustAdded] = useState(false);
  const productQuery = useQuery({ queryKey: ["product", slug], queryFn: () => api.product(slug) });
  const product = productQuery.data;
  const productsQuery = useQuery({
    queryKey: ["products", "related"],
    queryFn: () => api.products("?limit=24"),
    enabled: Boolean(product)
  });
  const related = useMemo(() => {
    if (!product) return [];
    return getRelatedProducts(product, productsQuery.data?.items ?? []);
  }, [product, productsQuery.data?.items]);

  if (productQuery.isLoading) {
    return <main className="container-pad py-8"><Skeleton className="h-[560px]" /></main>;
  }

  if (productQuery.isError || !product) {
    return (
      <main className="container-pad flex min-h-[50vh] flex-col justify-center gap-2 py-8">
        <h1 className="text-2xl font-semibold">Product unavailable</h1>
        <p className="text-muted-foreground">This listing could not be loaded.</p>
      </main>
    );
  }

  const image = product.images[activeImage] ?? product.images[0];
  const handleBack = () => {
    if (window.history.length > 1 && location.key !== "default") {
      navigate(-1);
      return;
    }
    navigate("/search");
  };
  const handleAddToCart = () => {
    add(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 320);
  };
  const handleWhatsAppStart = () => {
    ensure(product);
    navigate("/cart");
  };

  return (
    <>
      <Seo
        title={`${product.name} | RevLane`}
        description={product.description}
        image={imageUrl(image?.url)}
      />
      <main className="container-pad space-y-12 py-8 sm:py-10">
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-md border border-white/[0.08] bg-card/70 px-3 py-2 text-sm font-medium text-muted-foreground shadow-soft transition duration-200 hover:-translate-x-0.5 hover:border-accent/40 hover:text-foreground"
          onClick={handleBack}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to browsing
        </button>
        <div className="grid items-start gap-8 lg:grid-cols-[1.08fr_0.92fr]">
          <section className="min-w-0 space-y-3">
            <div className="group relative aspect-[4/3] max-h-[70vh] min-h-0 w-full overflow-hidden rounded-lg border border-white/[0.08] bg-card shadow-soft">
              {image ? (
                <img
                  src={imageUrl(image.url)}
                  alt={image.alt_text ?? product.name}
                  width={1600}
                  height={1200}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  sizes="(min-width: 1024px) 52vw, calc(100vw - 2rem)"
                  className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]"
                />
              ) : (
                <div className="grid aspect-[4/3] w-full place-items-center bg-muted text-sm text-muted-foreground">
                  No image available
                </div>
              )}
            </div>
            <div className="flex max-w-full gap-3 overflow-x-auto pb-2">
              {product.images.map((item, index) => (
                <button
                  key={item.id}
                  className="h-16 w-20 shrink-0 overflow-hidden rounded-md border border-white/[0.08] opacity-75 transition hover:opacity-100 data-[active=true]:border-accent data-[active=true]:opacity-100 sm:h-20 sm:w-24"
                  data-active={index === activeImage}
                  onClick={() => setActiveImage(index)}
                >
                  <img
                    src={imageUrl(item.url)}
                    alt={item.alt_text}
                    width={96}
                    height={80}
                    loading="lazy"
                    decoding="async"
                    sizes="96px"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          </section>

          <section className="min-w-0 space-y-6">
            <div className="flex flex-wrap gap-2">
              <Badge className="bg-muted/45 text-foreground">{product.brand.name}</Badge>
              <Badge>{product.vehicle_brand.name}</Badge>
              <Badge>{product.scale.name}</Badge>
              <Badge>{product.condition}</Badge>
            </div>
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-4">
                <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{product.name}</h1>
                <ProductLikeButton product={product} size="md" className="mt-1 shrink-0" />
              </div>
              <p className="leading-7 text-muted-foreground">{product.description}</p>
            </div>
            <div className="grid grid-cols-2 gap-4 rounded-lg border border-white/[0.08] bg-card/90 p-4 shadow-soft">
              <div>
                <p className="text-sm text-muted-foreground">Price</p>
                <p className="text-2xl font-semibold">{formatMoney(product.price)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Stock</p>
                <p className="text-2xl font-semibold">
                  {product.quantity_remaining <= 2 && product.quantity_remaining > 0
                    ? `Hurry! Only ${product.quantity_remaining} left`
                    : `${product.quantity_remaining} left`}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Opening parts</p>
                <p className="font-medium">{product.opening_parts_info ?? "Not specified"}</p>
              </div>
            </div>
            <div className="grid gap-3 border-t border-white/[0.08] pt-2 sm:grid-cols-2">
              <Button
                disabled={product.quantity_remaining <= 0}
                onClick={handleAddToCart}
                className={justAdded ? "cart-added px-4" : "px-4"}
              >
                <ShoppingBag className="h-4 w-4" />
                Add to Cart
              </Button>
              <Button
                variant="outline"
                disabled={product.quantity_remaining <= 0}
                onClick={handleWhatsAppStart}
                className="px-4"
              >
                <MessageCircle className="h-4 w-4" />
                Checkout on WhatsApp
              </Button>
            </div>
          </section>
        </div>

        {related.length ? (
          <section className="space-y-5">
            <h2 className="text-2xl font-semibold tracking-tight">Related Products</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} imageFetchPriority="low" />
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </>
  );
}
