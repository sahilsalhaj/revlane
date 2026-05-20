import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, PackagePlus, Pencil, Search, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Seo } from "../components/seo";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { api } from "../lib/api";
import type { Product } from "../lib/types";
import { formatMoney } from "../lib/utils";
import { useAuthStore } from "../stores/auth-store";

type ProductDraft = {
  name: string;
  slug: string;
  brand_id: string;
  scale_id: string;
  price: string;
  quantity_remaining: string;
  condition: string;
  opening_parts_info: string;
  seller_internal_tag: string;
};

const emptyDraft: ProductDraft = {
  name: "",
  slug: "",
  brand_id: "",
  scale_id: "",
  price: "",
  quantity_remaining: "1",
  condition: "New",
  opening_parts_info: "No",
  seller_internal_tag: ""
};

function slugFromName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function draftFromProduct(product: Product): ProductDraft {
  return {
    name: product.name,
    slug: product.slug,
    brand_id: product.brand.id,
    scale_id: product.scale.id,
    price: product.price,
    quantity_remaining: product.quantity_remaining.toString(),
    condition: product.condition,
    opening_parts_info: product.opening_parts_info ?? "No",
    seller_internal_tag: product.seller_internal_tag ?? ""
  };
}

export function SellerPortal() {
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const productsQuery = useQuery({
    queryKey: ["seller-products"],
    queryFn: () => api.sellerProducts(token!),
    enabled: Boolean(token)
  });
  const brandsQuery = useQuery({ queryKey: ["brands"], queryFn: api.brands });
  const scalesQuery = useQuery({ queryKey: ["scales"], queryFn: api.scales });
  const payloadFromDraft = () => ({
    ...draft,
    slug: draft.slug || slugFromName(draft.name),
    description: `${draft.name} listed by RevLane with verified stock, collector-grade presentation, and opening parts: ${draft.opening_parts_info || "No"}.`,
    price: Number(draft.price || 0),
    quantity_remaining: Number(draft.quantity_remaining || 0),
    opening_parts_info: draft.opening_parts_info,
    tag_ids: [],
    is_featured: false,
    is_active: true
  });
  const createProduct = useMutation({
    mutationFn: () => api.createSellerProduct(token!, payloadFromDraft()),
    onSuccess: () => {
      setDraft({
        ...emptyDraft,
        brand_id: brandsQuery.data?.[0]?.id ?? "",
        scale_id: scalesQuery.data?.[0]?.id ?? ""
      });
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["search"] });
    }
  });
  const updateProduct = useMutation({
    mutationFn: () => api.updateSellerProduct(token!, editingId!, payloadFromDraft()),
    onSuccess: () => {
      setEditingId(null);
      setDraft(emptyDraft);
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["product"] });
      queryClient.invalidateQueries({ queryKey: ["search"] });
    }
  });
  const deleteProduct = useMutation({
    mutationFn: (productId: string) => api.deleteSellerProduct(token!, productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["product"] });
      queryClient.invalidateQueries({ queryKey: ["search"] });
    }
  });
  const uploadImages = useMutation({
    mutationFn: ({ productId, files }: { productId: string; files: File[] }) =>
      api.uploadSellerProductImages(token!, productId, files),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["product"] });
      queryClient.invalidateQueries({ queryKey: ["search"] });
    }
  });
  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);
  const filtered = useMemo(
    () => products.filter((product) => product.name.toLowerCase().includes(query.toLowerCase())),
    [products, query]
  );

  return (
    <>
      <Seo
        title="Seller Portal | RevLane"
        description="Manage diecast inventory, pricing, stock, product images, brands, scales, and seller listings."
      />
      <main className="min-h-screen bg-[#0b0c0f] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-accent">RevLane Seller</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">Inventory Dashboard</h1>
            <p className="text-sm text-muted-foreground">Manage listings, stock, pricing, and product images for your shop.</p>
          </div>
          <Button onClick={() => document.getElementById("seller-product-form")?.scrollIntoView({ behavior: "smooth" })}>
            <PackagePlus className="h-4 w-4" />
            New Product
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Metric label="Active products" value={products.length.toString()} />
          <Metric
            label="Total stock"
            value={products.reduce((sum, product) => sum + product.quantity_remaining, 0).toString()}
          />
          <Metric
            label="Inventory value"
            value={formatMoney(products.reduce((sum, product) => sum + Number(product.price) * product.quantity_remaining, 0))}
          />
        </div>

        <section className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <Card className="border-white/[0.08] bg-[#111318] shadow-soft">
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle>Inventory</CardTitle>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="text-left text-muted-foreground">
                    <tr>
                      <th className="py-3">Product</th>
                      <th>Brand</th>
                      <th>Scale</th>
                      <th>Stock</th>
                      <th>Images</th>
                      <th>Price</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((product) => (
                      <tr key={product.id} className="border-t border-border">
                        <td className="max-w-72 truncate py-4 font-medium">{product.name}</td>
                        <td>{product.brand.name}</td>
                        <td>{product.scale.name}</td>
                        <td><Badge>{product.quantity_remaining}</Badge></td>
                        <td>{product.images.length}/5</td>
                        <td>{formatMoney(product.price)}</td>
                        <td className="text-right">
                          <div className="flex justify-end gap-1">
                            <label
                              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-md transition hover:bg-muted has-[:disabled]:pointer-events-none has-[:disabled]:opacity-40"
                              title={product.images.length >= 5 ? "Image limit reached" : "Upload images"}
                            >
                              <ImagePlus className="h-4 w-4" />
                              <input
                                className="sr-only"
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                multiple
                                disabled={product.images.length >= 5 || uploadImages.isPending}
                                onChange={(event) => {
                                  const selected = Array.from(event.target.files ?? []);
                                  const remainingSlots = Math.max(0, 5 - product.images.length);
                                  if (selected.length && remainingSlots) {
                                    uploadImages.mutate({ productId: product.id, files: selected.slice(0, remainingSlots) });
                                  }
                                  event.currentTarget.value = "";
                                }}
                              />
                            </label>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setEditingId(product.id);
                                setDraft(draftFromProduct(product));
                                document.getElementById("seller-product-form")?.scrollIntoView({ behavior: "smooth" });
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => deleteProduct.mutate(product.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card id="seller-product-form" className="border-white/[0.08] bg-[#111318] shadow-soft">
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <CardTitle>{editingId ? "Edit Product" : "Add Product"}</CardTitle>
                {editingId ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setEditingId(null);
                      setDraft(emptyDraft);
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                placeholder="Product name"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              />
              <Input
                placeholder="SEO slug"
                value={draft.slug}
                onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
              />
              <Select
                value={draft.brand_id}
                onChange={(event) => setDraft({ ...draft, brand_id: event.target.value })}
              >
                <option value="">Brand</option>
                {(brandsQuery.data ?? []).map((brand) => (
                  <option key={brand.id} value={brand.id}>{brand.name}</option>
                ))}
              </Select>
              <Select
                value={draft.scale_id}
                onChange={(event) => setDraft({ ...draft, scale_id: event.target.value })}
              >
                <option value="">Scale</option>
                {(scalesQuery.data ?? []).map((scale) => (
                  <option key={scale.id} value={scale.id}>{scale.name}</option>
                ))}
              </Select>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  placeholder="Price"
                  inputMode="numeric"
                  value={draft.price}
                  onChange={(event) => setDraft({ ...draft, price: event.target.value })}
                />
                <Input
                  placeholder="Stock"
                  inputMode="numeric"
                  value={draft.quantity_remaining}
                  onChange={(event) => setDraft({ ...draft, quantity_remaining: event.target.value })}
                />
              </div>
              <Input
                placeholder="Condition"
                value={draft.condition}
                onChange={(event) => setDraft({ ...draft, condition: event.target.value })}
              />
              <Input
                placeholder="Opening parts"
                value={draft.opening_parts_info}
                onChange={(event) => setDraft({ ...draft, opening_parts_info: event.target.value })}
              />
              <Input
                placeholder="Internal tag"
                value={draft.seller_internal_tag}
                onChange={(event) => setDraft({ ...draft, seller_internal_tag: event.target.value })}
              />
              {createProduct.error || updateProduct.error ? (
                <p className="text-sm text-destructive">Product could not be saved. Check required fields.</p>
              ) : null}
              <Button
                className="w-full"
                disabled={!draft.name || !draft.brand_id || !draft.scale_id || createProduct.isPending || updateProduct.isPending}
                onClick={() => (editingId ? updateProduct.mutate() : createProduct.mutate())}
              >
                {editingId ? "Update Product" : "Save Product"}
              </Button>
              {uploadImages.error ? (
                <p className="text-sm text-destructive">Image upload failed. Use JPG, PNG, or WebP under 5MB.</p>
              ) : null}
            </CardContent>
          </Card>
        </section>
        </div>
      </main>
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card className="border-white/[0.08] bg-[#111318] shadow-soft">
      <CardHeader>
        <p className="text-sm text-muted-foreground">{label}</p>
        <CardTitle className="text-2xl">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}
