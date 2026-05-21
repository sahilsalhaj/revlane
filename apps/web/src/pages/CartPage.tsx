import { useMutation } from "@tanstack/react-query";
import { Minus, Plus, Trash2 } from "lucide-react";

import { Seo } from "../components/seo";
import { Button } from "../components/ui/button";
import { api, imageUrl } from "../lib/api";
import { formatMoney } from "../lib/utils";
import { useCartLines, useCartStore } from "../stores/cart-store";

export function CartPage() {
  const lines = useCartLines();
  const setQuantity = useCartStore((state) => state.setQuantity);
  const remove = useCartStore((state) => state.remove);
  const clear = useCartStore((state) => state.clear);
  const subtotal = lines.reduce((sum, line) => sum + Number(line.product.price) * line.quantity, 0);
  const checkout = useMutation({
    mutationFn: () =>
      api.whatsapp(
        lines.map((line) => ({
          product_id: line.product.id,
          name: line.product.name,
          quantity: line.quantity,
          price: Number(line.product.price)
        }))
      ),
    onSuccess: (data) => {
      clear();
      window.open(data.url, "_blank", "noopener,noreferrer");
    }
  });

  return (
    <>
      <Seo title="Cart | RevLane" description="Review your diecast cart and checkout through WhatsApp." />
      <main className="container-pad grid gap-8 py-8 sm:py-10 lg:grid-cols-[1fr_380px]">
        <section className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-accent">Checkout</p>
            <h1 className="text-3xl font-semibold tracking-tight">Cart</h1>
            <p className="text-sm text-muted-foreground">
              Confirm quantities, open WhatsApp, and we will coordinate payment and Pan-India shipping manually.
            </p>
          </div>
          {lines.length === 0 ? (
            <div className="rounded-lg border border-white/[0.08] bg-card/90 p-8 text-muted-foreground">
              Your cart is empty.
            </div>
          ) : (
            lines.map((line) => (
              <article key={line.product.id} className="flex gap-4 rounded-lg border border-white/[0.08] bg-card/90 p-3 shadow-soft">
                {line.product.images[0] ? (
                  <img
                    src={imageUrl(line.product.images[0].url)}
                    alt={line.product.name}
                    width={96}
                    height={96}
                    loading="lazy"
                    decoding="async"
                    sizes="96px"
                    className="h-24 w-24 rounded-md object-cover"
                  />
                ) : (
                  <div className="grid h-24 w-24 shrink-0 place-items-center rounded-md bg-muted text-[11px] text-muted-foreground">
                    No image
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <h2 className="line-clamp-2 font-semibold">{line.product.name}</h2>
                  <p className="text-sm text-muted-foreground">{formatMoney(line.product.price)}</p>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="icon" onClick={() => setQuantity(line.product.id, line.quantity - 1)}>
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="w-8 text-center">{line.quantity}</span>
                    <Button variant="outline" size="icon" onClick={() => setQuantity(line.product.id, line.quantity + 1)}>
                      <Plus className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => remove(line.product.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
        <aside className="h-fit rounded-lg border border-white/[0.08] bg-card/95 p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <strong className="text-xl">{formatMoney(subtotal)}</strong>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            WhatsApp checkout keeps the MVP simple: order confirmation, payment details, and shipping are handled directly.
          </p>
          <Button className="mt-5 w-full" disabled={!lines.length || checkout.isPending} onClick={() => checkout.mutate()}>
            Checkout on WhatsApp
          </Button>
        </aside>
      </main>
    </>
  );
}
