import { motion } from "framer-motion";
import { Link } from "react-router-dom";

import { useCartStore } from "../stores/cart-store";
import type { Product } from "../lib/types";
import { formatMoney } from "../lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

export function ProductCard({ product }: { product: Product }) {
  const add = useCartStore((state) => state.add);
  const image = product.images[0];
  const outOfStock = product.quantity_remaining <= 0;

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="group overflow-hidden rounded-lg border border-border bg-card"
    >
      <Link to={`/products/${product.slug}`} className="block">
        <div className="aspect-[4/3] overflow-hidden bg-muted">
          {image ? (
            <img
              src={image.url}
              alt={image.alt_text ?? product.name}
              loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No image</div>
          )}
        </div>
      </Link>
      <div className="space-y-4 p-4">
        <div className="flex flex-wrap gap-2">
          <Badge>{product.brand.name}</Badge>
          <Badge>{product.scale.name}</Badge>
          <Badge className={outOfStock ? "text-destructive" : ""}>
            {outOfStock ? "Sold out" : `${product.quantity_remaining} left`}
          </Badge>
        </div>
        <Link to={`/products/${product.slug}`} className="block">
          <h3 className="line-clamp-2 min-h-12 text-base font-semibold leading-6 text-foreground">
            {product.name}
          </h3>
        </Link>
        <div className="flex items-center justify-between gap-3">
          <p className="text-lg font-semibold">{formatMoney(product.price)}</p>
          <Button size="sm" disabled={outOfStock} onClick={() => add(product)}>
            Add
          </Button>
        </div>
      </div>
    </motion.article>
  );
}
