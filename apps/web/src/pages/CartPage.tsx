import { useMutation } from "@tanstack/react-query";
import { Minus, Plus, Trash2 } from "lucide-react";

import { Seo } from "../components/seo";
import { Button } from "../components/ui/button";
import { api } from "../lib/api";
import { formatMoney } from "../lib/utils";
import { useCartLines, useCartStore } from "../stores/cart-store";

export function CartPage() {
  const lines = useCartLines();
  const setQuantity = useCartStore((state) => state.setQuantity);
  const remove = useCartStore((state) => state.remove);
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
      window.open(data.url, "_blank", "noopener,noreferrer");
    }
  });

  return (
    <>
      <Seo title="Cart | Diecast Reserve" description="Review your diecast cart and checkout through WhatsApp." />
      <main className="container-pad grid gap-8 py-8 lg:grid-cols-[1fr_360px]">
        <section className="space-y-4">
          <h1 className="text-3xl font-semibold">Cart</h1>
          {lines.length === 0 ? (
            <div className="rounded-lg border border-border bg-card p-8 text-muted-foreground">
              Your cart is empty.
            </div>
          ) : (
            lines.map((line) => (
              <article key={line.product.id} className="flex gap-4 rounded-lg border border-border bg-card p-3">
                <img
                  src={line.product.images[0]?.url}
                  alt={line.product.name}
                  className="h-24 w-24 rounded-md object-cover"
                />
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
        <aside className="h-fit rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <strong className="text-xl">{formatMoney(subtotal)}</strong>
          </div>
          <Button className="mt-5 w-full" disabled={!lines.length || checkout.isPending} onClick={() => checkout.mutate()}>
            Checkout on WhatsApp
          </Button>
        </aside>
      </main>
    </>
  );
}
