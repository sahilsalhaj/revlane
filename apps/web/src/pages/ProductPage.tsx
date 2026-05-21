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
import { formatMoney } from "../lib/utils";
import { useCartStore } from "../stores/cart-store";

export function ProductPage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const add = useCartStore((state) => state.add);
  const ensure = useCartStore((state) => state.ensure);
  const [activeImage, setActiveImage] = useState(0);
  const [justAdded, setJustAdded] = useState(false);
  const productQuery = useQuery({ queryKey: ["product", slug], queryFn: () => api.product(slug) });
  const productsQuery = useQuery({ queryKey: ["products"], queryFn: () => api.products() });
  const product = productQuery.data;
  const related = useMemo(() => {
    if (!product) return [];
    return (productsQuery.data?.items ?? [])
      .filter((item) => item.id !== product.id && item.brand.slug === product.brand.slug)
      .slice(0, 3);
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
        <div className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr]">
          <section className="space-y-3">
            <div className="group relative overflow-hidden rounded-lg border border-white/[0.08] bg-card shadow-soft">
              {image ? (
                <img
                  src={imageUrl(image.url)}
                  alt={image.alt_text ?? product.name}
                  className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.035]"
                />
              ) : (
                <div className="grid aspect-[4/3] w-full place-items-center bg-muted text-sm text-muted-foreground">
                  No image available
                </div>
              )}
            </div>
            <div className="flex gap-3 overflow-x-auto">
              {product.images.map((item, index) => (
                <button
                  key={item.id}
                  className="h-20 w-24 shrink-0 overflow-hidden rounded-md border border-white/[0.08] opacity-75 transition hover:opacity-100 data-[active=true]:border-accent data-[active=true]:opacity-100"
                  data-active={index === activeImage}
                  onClick={() => setActiveImage(index)}
                >
                  <img src={imageUrl(item.url)} alt={item.alt_text} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-6">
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
            <div className="grid gap-3 sm:grid-cols-2">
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
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </>
  );
}
