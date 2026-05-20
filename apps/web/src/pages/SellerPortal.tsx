import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, PackagePlus, Pencil, Search, Trash2, Upload, X } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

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
  description: string;
  brand_id: string;
  scale_id: string;
  price: string;
  quantity_remaining: string;
  condition: string;
  opening_parts_info: string;
  seller_internal_tag: string;
};

type SelectedImage = {
  id: string;
  file: File;
  previewUrl: string;
};

const emptyDraft: ProductDraft = {
  name: "",
  slug: "",
  description: "",
  brand_id: "",
  scale_id: "",
  price: "",
  quantity_remaining: "",
  condition: "",
  opening_parts_info: "",
  seller_internal_tag: ""
};

function slugFromName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function draftFromProduct(product: Product): ProductDraft {
  return {
    name: product.name,
    slug: product.slug,
    description: product.description,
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
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const selectedImagesRef = useRef<SelectedImage[]>([]);
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const productsQuery = useQuery({
    queryKey: ["seller-products"],
    queryFn: () => api.sellerProducts(token!),
    enabled: Boolean(token)
  });
  const brandsQuery = useQuery({ queryKey: ["brands"], queryFn: api.brands });
  const scalesQuery = useQuery({ queryKey: ["scales"], queryFn: api.scales });
  useEffect(() => {
    selectedImagesRef.current = selectedImages;
  }, [selectedImages]);
  useEffect(
    () => () => {
      selectedImagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl));
    },
    []
  );
  const payloadFromDraft = () => {
    const generatedDescription = `${draft.name} listed by RevLane with verified stock, collector-grade presentation, and opening parts: ${draft.opening_parts_info || "No"}.`;
    const description = draft.description.trim();
    return {
      ...draft,
      slug: draft.slug || slugFromName(draft.name),
      description: description.length >= 10 ? description : generatedDescription,
      price: Number(draft.price || 0),
      quantity_remaining: Number(draft.quantity_remaining || 0),
      condition: draft.condition || "New",
      opening_parts_info: draft.opening_parts_info || null,
      seller_internal_tag: draft.seller_internal_tag || null,
      tag_ids: [],
      is_featured: false,
      is_active: true
    };
  };
  const createProduct = useMutation({
    mutationFn: async () => {
      const product = await api.createSellerProduct(token!, payloadFromDraft());
      if (selectedImages.length === 0) return product;
      return api.uploadSellerProductImages(
        token!,
        product.id,
        selectedImages.map((image) => image.file)
      );
    },
    onSuccess: () => {
      setDraft(emptyDraft);
      clearSelectedImages();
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
      clearSelectedImages();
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
  const saveError = createProduct.error || updateProduct.error;
  const canSave = Boolean(draft.name && draft.brand_id && draft.scale_id && draft.price);

  function clearSelectedImages() {
    selectedImagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl));
    selectedImagesRef.current = [];
    setSelectedImages([]);
    setImageNotice(null);
  }

  function handleImageSelection(files: FileList | null) {
    const incoming = Array.from(files ?? []);
    if (!incoming.length) return;
    const remainingSlots = 5 - selectedImages.length;
    if (remainingSlots <= 0) {
      setImageNotice("Image limit reached.");
      return;
    }
    const accepted = incoming.slice(0, remainingSlots).map((file, index) => ({
      id: `${file.name}-${file.lastModified}-${file.size}-${Date.now()}-${index}`,
      file,
      previewUrl: URL.createObjectURL(file)
    }));
    setSelectedImages((current) => [...current, ...accepted]);
    setImageNotice(incoming.length > remainingSlots ? `Only the first ${remainingSlots} image(s) were added.` : null);
  }

  function removeSelectedImage(imageId: string) {
    setSelectedImages((current) => {
      const removed = current.find((image) => image.id === imageId);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      const next = current.filter((image) => image.id !== imageId);
      selectedImagesRef.current = next;
      return next;
    });
    setImageNotice(null);
  }

  function resetForNewProduct() {
    setEditingId(null);
    setDraft(emptyDraft);
    clearSelectedImages();
    document.getElementById("seller-product-form")?.scrollIntoView({ behavior: "smooth" });
  }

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
          <Button onClick={resetForNewProduct}>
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

        <section className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Card className="min-w-0 border-white/[0.08] bg-[#111318] shadow-soft">
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle>Inventory</CardTitle>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="seller-inventory-search"
                    name="seller-inventory-search"
                    className="pl-9"
                    autoComplete="off"
                    placeholder="Search inventory"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="min-w-0">
              <div className="space-y-3 md:hidden">
                {filtered.map((product) => (
                  <div key={product.id} className="rounded-md border border-border bg-[#0c0d10]/70 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{product.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {product.brand.name} / {product.scale.name}
                        </p>
                      </div>
                      <Badge>{product.quantity_remaining}</Badge>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-sm">
                      <span>{formatMoney(product.price)}</span>
                      <span className="text-muted-foreground">{product.images.length}/5 images</span>
                    </div>
                    <div className="mt-3 flex justify-end gap-1">
                      <ProductImageUploadButton
                        idPrefix="mobile"
                        product={product}
                        disabled={product.images.length >= 5 || uploadImages.isPending}
                        onUpload={(files) => {
                          const remainingSlots = Math.max(0, 5 - product.images.length);
                          if (files.length && remainingSlots) {
                            uploadImages.mutate({ productId: product.id, files: files.slice(0, remainingSlots) });
                          }
                        }}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingId(product.id);
                          setDraft(draftFromProduct(product));
                          clearSelectedImages();
                          document.getElementById("seller-product-form")?.scrollIntoView({ behavior: "smooth" });
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => deleteProduct.mutate(product.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden w-full overflow-x-auto md:block">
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
                            <ProductImageUploadButton
                              idPrefix="table"
                              product={product}
                              disabled={product.images.length >= 5 || uploadImages.isPending}
                              onUpload={(files) => {
                                const remainingSlots = Math.max(0, 5 - product.images.length);
                                if (files.length && remainingSlots) {
                                  uploadImages.mutate({ productId: product.id, files: files.slice(0, remainingSlots) });
                                }
                              }}
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setEditingId(product.id);
                                setDraft(draftFromProduct(product));
                                clearSelectedImages();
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

          <Card id="seller-product-form" className="min-w-0 border-white/[0.08] bg-[#111318] shadow-soft">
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
                      clearSelectedImages();
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                ) : null}
              </div>
            </CardHeader>
            <CardContent>
              <form
                className="space-y-5"
                autoComplete="off"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (editingId) updateProduct.mutate();
                  else createProduct.mutate();
                }}
              >
                <div className="space-y-4">
                  <FormField label="Product name" htmlFor="product-title" hint="Use the collector-facing display name.">
                    <Input
                      id="product-title"
                      name="rl-product-title"
                      placeholder="Nissan Skyline R34 Z Tune"
                      autoComplete="off"
                      value={draft.name}
                      onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    />
                  </FormField>
                  <FormField label="SEO slug" htmlFor="product-slug" hint="Leave blank to generate it from the name.">
                    <Input
                      id="product-slug"
                      name="rl-product-slug"
                      placeholder="nissan-r34-z-tune"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={draft.slug}
                      onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
                    />
                  </FormField>
                  <FormField label="Description" htmlFor="product-description" hint="Optional; RevLane can generate a short listing note.">
                    <textarea
                      id="product-description"
                      name="rl-product-description"
                      className="min-h-24 w-full rounded-md border border-border bg-[#0c0d10] px-3 py-2 text-sm text-foreground outline-none transition duration-200 placeholder:text-muted-foreground/70 focus:border-accent focus:ring-2 focus:ring-accent/25"
                      autoComplete="off"
                      placeholder="Premium collector model with display-ready packaging and verified stock."
                      value={draft.description}
                      onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                    />
                  </FormField>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Brand" htmlFor="product-brand">
                    <Select
                      id="product-brand"
                      name="rl-product-brand"
                      autoComplete="off"
                      value={draft.brand_id}
                      onChange={(event) => setDraft({ ...draft, brand_id: event.target.value })}
                    >
                      <option value="">Select brand</option>
                      {(brandsQuery.data ?? []).map((brand) => (
                        <option key={brand.id} value={brand.id}>{brand.name}</option>
                      ))}
                    </Select>
                  </FormField>
                  <FormField label="Scale" htmlFor="product-scale">
                    <Select
                      id="product-scale"
                      name="rl-product-scale"
                      autoComplete="off"
                      value={draft.scale_id}
                      onChange={(event) => setDraft({ ...draft, scale_id: event.target.value })}
                    >
                      <option value="">Select scale</option>
                      {(scalesQuery.data ?? []).map((scale) => (
                        <option key={scale.id} value={scale.id}>{scale.name}</option>
                      ))}
                    </Select>
                  </FormField>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Price" htmlFor="product-price" hint="Use the listing price in INR.">
                    <Input
                      id="product-price"
                      name="rl-product-price"
                      placeholder="3900"
                      inputMode="decimal"
                      autoComplete="off"
                      value={draft.price}
                      onChange={(event) => setDraft({ ...draft, price: event.target.value })}
                    />
                  </FormField>
                  <FormField label="Stock" htmlFor="product-stock">
                    <Input
                      id="product-stock"
                      name="rl-product-stock"
                      placeholder="1"
                      inputMode="numeric"
                      autoComplete="off"
                      value={draft.quantity_remaining}
                      onChange={(event) => setDraft({ ...draft, quantity_remaining: event.target.value })}
                    />
                  </FormField>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Condition" htmlFor="product-condition">
                    <Input
                      id="product-condition"
                      name="rl-product-condition"
                      placeholder="New"
                      autoComplete="off"
                      value={draft.condition}
                      onChange={(event) => setDraft({ ...draft, condition: event.target.value })}
                    />
                  </FormField>
                  <FormField label="Opening parts" htmlFor="product-opening-parts">
                    <Input
                      id="product-opening-parts"
                      name="rl-product-opening-parts"
                      placeholder="Doors, bonnet"
                      autoComplete="off"
                      value={draft.opening_parts_info}
                      onChange={(event) => setDraft({ ...draft, opening_parts_info: event.target.value })}
                    />
                  </FormField>
                </div>

                <FormField label="Internal SKU" htmlFor="product-internal-sku" hint="Private shop reference; customers will not see this.">
                  <Input
                    id="product-internal-sku"
                    name="rl-product-sku"
                    placeholder="MHD-R34-ZT"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={draft.seller_internal_tag}
                    onChange={(event) => setDraft({ ...draft, seller_internal_tag: event.target.value })}
                  />
                </FormField>

                {!editingId ? (
                  <div className="rounded-md border border-white/[0.08] bg-[#0c0d10]/70 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">Product images</p>
                        <p className="mt-1 text-xs text-muted-foreground">{selectedImages.length}/5 images selected</p>
                      </div>
                      <label
                        htmlFor="new-product-images"
                        className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md border border-border px-3 text-xs font-medium transition hover:border-accent/50 hover:bg-muted"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Choose
                      </label>
                      <input
                        id="new-product-images"
                        name="rl-product-images"
                        className="sr-only"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        multiple
                        autoComplete="off"
                        disabled={selectedImages.length >= 5 || createProduct.isPending}
                        onChange={(event) => {
                          handleImageSelection(event.target.files);
                          event.currentTarget.value = "";
                        }}
                      />
                    </div>
                    {selectedImages.length ? (
                      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                        {selectedImages.map((image) => (
                          <div key={image.id} className="group relative aspect-square overflow-hidden rounded-md border border-border bg-muted">
                            <img src={image.previewUrl} alt={image.file.name} className="h-full w-full object-cover" />
                            <button
                              type="button"
                              aria-label={`Remove ${image.file.name}`}
                              className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-md bg-black/70 text-white opacity-100 transition hover:bg-black sm:opacity-0 sm:group-hover:opacity-100"
                              onClick={() => removeSelectedImage(image.id)}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    <p className="mt-2 text-xs text-muted-foreground">JPG, PNG, or WebP. Maximum 5MB each.</p>
                    {imageNotice ? <p className="mt-2 text-xs text-accent">{imageNotice}</p> : null}
                  </div>
                ) : null}

                {saveError ? (
                  <p className="text-sm text-destructive">Product could not be saved. Check required fields and image formats.</p>
                ) : null}
                <Button
                  type="submit"
                  className="w-full"
                  disabled={!canSave || createProduct.isPending || updateProduct.isPending}
                >
                  {editingId ? "Update Product" : createProduct.isPending ? "Saving Product" : "Save Product"}
                </Button>
              </form>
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

function FormField({
  label,
  htmlFor,
  hint,
  children
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5" htmlFor={htmlFor}>
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint ? <span className="block text-xs leading-5 text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

function ProductImageUploadButton({
  idPrefix,
  product,
  disabled,
  onUpload
}: {
  idPrefix: string;
  product: Product;
  disabled: boolean;
  onUpload: (files: File[]) => void;
}) {
  const inputId = `${idPrefix}-product-image-upload-${product.id}`;
  return (
    <label
      htmlFor={inputId}
      className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-md transition hover:bg-muted has-[:disabled]:pointer-events-none has-[:disabled]:opacity-40"
      title={product.images.length >= 5 ? "Image limit reached" : "Upload images"}
    >
      <ImagePlus className="h-4 w-4" />
      <input
        id={inputId}
        className="sr-only"
        name={inputId}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        autoComplete="off"
        disabled={disabled}
        onChange={(event) => {
          onUpload(Array.from(event.target.files ?? []));
          event.currentTarget.value = "";
        }}
      />
    </label>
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
