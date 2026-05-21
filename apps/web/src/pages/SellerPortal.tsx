import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ImagePlus, PackagePlus, Pencil, Search, Trash2, Upload, X } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Seo } from "../components/seo";
import { SearchableSelect } from "../components/searchable-select";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { api, imageUrl } from "../lib/api";
import type { Product } from "../lib/types";
import { formatMoney } from "../lib/utils";
import { useSellerAuthStore } from "../stores/auth-store";

type ProductDraft = {
  name: string;
  brand_id: string;
  vehicle_brand_id: string;
  scale_id: string;
  price: string;
  quantity_remaining: string;
  opening_parts_info: string;
};

type SelectedImage = {
  id: string;
  file: File;
  previewUrl: string;
};

const emptyDraft: ProductDraft = {
  name: "",
  brand_id: "",
  vehicle_brand_id: "",
  scale_id: "",
  price: "",
  quantity_remaining: "1",
  opening_parts_info: ""
};

function draftFromProduct(product: Product): ProductDraft {
  return {
    name: product.name,
    brand_id: product.brand.id,
    vehicle_brand_id: product.vehicle_brand.id,
    scale_id: product.scale.id,
    price: product.price,
    quantity_remaining: product.quantity_remaining.toString(),
    opening_parts_info: product.opening_parts_info ?? "No"
  };
}

export function SellerPortal() {
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const selectedImagesRef = useRef<SelectedImage[]>([]);
  const token = useSellerAuthStore((state) => state.token);
  const clearAuth = useSellerAuthStore((state) => state.clear);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const productsQuery = useQuery({
    queryKey: ["seller-products", token],
    queryFn: () => api.sellerProducts(token!),
    enabled: Boolean(token)
  });
  const brandsQuery = useQuery({ queryKey: ["brands"], queryFn: api.brands });
  const vehicleBrandsQuery = useQuery({ queryKey: ["vehicle-brands"], queryFn: api.vehicleBrands });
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
    return {
      ...draft,
      description: generatedDescription,
      price: Number(draft.price || 0),
      quantity_remaining: Number(draft.quantity_remaining || 1),
      condition: "New",
      opening_parts_info: draft.opening_parts_info || null,
      seller_internal_tag: null,
      tag_ids: [],
      is_featured: false,
      is_active: true
    };
  };
  const createProduct = useMutation({
    mutationFn: async () => {
      const product = await api.createSellerProduct(token!, payloadFromDraft());
      if (selectedImages.length === 0) return { product, imageUploadFailed: false };
      try {
        return {
          product: await api.uploadSellerProductImages(
            token!,
            product.id,
            selectedImages.map((image) => image.file)
          ),
          imageUploadFailed: false
        };
      } catch {
        return { product, imageUploadFailed: true };
      }
    },
    onSuccess: ({ imageUploadFailed }) => {
      setSaveNotice(imageUploadFailed ? "Product saved, but some images could not be uploaded." : "Product saved.");
      setIsFormOpen(false);
      setDraft(emptyDraft);
      clearSelectedImages();
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["search"] });
    }
  });
  const updateProduct = useMutation({
    mutationFn: async () => {
      const product = await api.updateSellerProduct(token!, editingId!, payloadFromDraft());
      if (selectedImages.length === 0) return { product, imageUploadFailed: false };
      try {
        return {
          product: await api.uploadSellerProductImages(
            token!,
            product.id,
            selectedImages.map((image) => image.file)
          ),
          imageUploadFailed: false
        };
      } catch {
        return { product, imageUploadFailed: true };
      }
    },
    onSuccess: ({ imageUploadFailed }) => {
      setSaveNotice(imageUploadFailed ? "Product saved, but some images could not be uploaded." : "Product saved.");
      setEditingId(null);
      setIsFormOpen(false);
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
  const deleteImage = useMutation({
    mutationFn: ({ productId, imageId }: { productId: string; imageId: string }) =>
      api.deleteSellerProductImage(token!, productId, imageId),
    onSuccess: () => {
      setImageNotice("Image removed.");
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["product"] });
      queryClient.invalidateQueries({ queryKey: ["search"] });
    }
  });
  const reorderImages = useMutation({
    mutationFn: ({ productId, imageIds }: { productId: string; imageIds: string[] }) =>
      api.reorderSellerProductImages(token!, productId, imageIds),
    onSuccess: () => {
      setImageNotice("Image order updated.");
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["product"] });
      queryClient.invalidateQueries({ queryKey: ["search"] });
    }
  });
  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);
  const filtered = useMemo(
    () =>
      products.filter((product) => {
        const term = query.toLowerCase();
        return (
          product.name.toLowerCase().includes(term) ||
          product.brand.name.toLowerCase().includes(term) ||
          product.vehicle_brand.name.toLowerCase().includes(term)
        );
      }),
    [products, query]
  );
  const saveError = createProduct.error || updateProduct.error;
  const canSave = Boolean(draft.name && draft.brand_id && draft.vehicle_brand_id && draft.scale_id && draft.price);
  const vehicleBrandOptions = (vehicleBrandsQuery.data ?? []).map((brand) => ({ value: brand.id, label: brand.name }));
  const otherVehicleBrandId = (vehicleBrandsQuery.data ?? []).find((brand) => brand.slug === "other-brand")?.id;
  const editingProduct = products.find((product) => product.id === editingId);

  useEffect(() => {
    if (!isFormOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setEditingId(null);
        setIsFormOpen(false);
        setDraft(emptyDraft);
        selectedImagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl));
        selectedImagesRef.current = [];
        setSelectedImages([]);
        setImageNotice(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFormOpen]);

  function clearSelectedImages() {
    selectedImagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl));
    selectedImagesRef.current = [];
    setSelectedImages([]);
    setImageNotice(null);
  }

  function handleImageSelection(files: FileList | null) {
    const incoming = Array.from(files ?? []);
    if (!incoming.length) return;
    const remainingSlots = 5 - (editingProduct?.images.length ?? 0) - selectedImages.length;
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

  function moveExistingImage(product: Product, imageId: string, direction: -1 | 1) {
    const currentIndex = product.images.findIndex((image) => image.id === imageId);
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= product.images.length) return;
    const imageIds = product.images.map((image) => image.id);
    [imageIds[currentIndex], imageIds[nextIndex]] = [imageIds[nextIndex], imageIds[currentIndex]];
    reorderImages.mutate({ productId: product.id, imageIds });
  }

  function resetForNewProduct() {
    setSaveNotice(null);
    setEditingId(null);
    setDraft(emptyDraft);
    clearSelectedImages();
    setIsFormOpen(true);
  }

  function openEditor(product: Product) {
    setSaveNotice(null);
    setEditingId(product.id);
    setDraft(draftFromProduct(product));
    clearSelectedImages();
    setIsFormOpen(true);
  }

  function closeEditor() {
    setEditingId(null);
    setIsFormOpen(false);
    setDraft(emptyDraft);
    clearSelectedImages();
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
          <Button
            variant="outline"
            onClick={() => {
              clearAuth();
              navigate("/login?role=seller", { replace: true });
            }}
          >
            Sign out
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

        <section className="min-w-0">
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
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {filtered.map((product) => {
                  const lowStock = product.quantity_remaining <= 2;
                  return (
                    <article
                      key={product.id}
                      className="group min-w-0 rounded-lg border border-white/[0.08] bg-[#0c0d10]/75 p-3 transition duration-200 hover:-translate-y-0.5 hover:border-accent/35 hover:bg-[#111318]"
                    >
                      <div className="flex gap-3">
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                          {product.images[0] ? (
                            <img
                              src={imageUrl(product.images[0].url)}
                              alt={product.images[0].alt_text}
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <div className="grid h-full place-items-center text-[11px] text-muted-foreground">No image</div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="line-clamp-2 text-sm font-semibold leading-5">{product.name}</h3>
                            {lowStock ? <Badge className="shrink-0 text-accent">Low</Badge> : null}
                          </div>
                          <p className="mt-1 truncate text-xs text-muted-foreground">
                            {product.brand.name} / {product.vehicle_brand.name} / {product.scale.name}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                            <Badge>{product.quantity_remaining} stock</Badge>
                            <Badge>{formatMoney(product.price)}</Badge>
                            <span className="text-muted-foreground">{product.images.length}/5 images</span>
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 flex justify-end gap-1 border-t border-white/[0.08] pt-3">
                        <ProductImageUploadButton
                          idPrefix="card"
                          product={product}
                          disabled={product.images.length >= 5 || uploadImages.isPending}
                          onUpload={(files) => {
                            const remainingSlots = Math.max(0, 5 - product.images.length);
                            if (files.length && remainingSlots) {
                              uploadImages.mutate({ productId: product.id, files: files.slice(0, remainingSlots) });
                            }
                          }}
                        />
                        <Button variant="ghost" size="icon" onClick={() => openEditor(product)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteProduct.mutate(product.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </CardContent>
          </Card>
          {saveNotice ? <p className="mt-3 text-sm text-accent">{saveNotice}</p> : null}

          {isFormOpen ? (
          <div
            className="fixed inset-0 z-50 overflow-y-auto bg-black/70 px-4 py-6 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeEditor();
            }}
          >
          <Card id="seller-product-form" className="mx-auto min-w-0 max-w-xl border-white/[0.08] bg-[#111318] shadow-[0_24px_80px_rgba(0,0,0,0.5)]">
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <CardTitle>{editingId ? "Edit Product" : "Add Product"}</CardTitle>
                <Button variant="ghost" size="icon" onClick={closeEditor}>
                  <X className="h-4 w-4" />
                </Button>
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
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Diecast Brand" htmlFor="product-brand">
                    <Select
                      id="product-brand"
                      name="rl-product-brand"
                      autoComplete="off"
                      value={draft.brand_id}
                      onChange={(event) => setDraft({ ...draft, brand_id: event.target.value })}
                    >
                      <option value="">Select diecast brand</option>
                      {(brandsQuery.data ?? []).map((brand) => (
                        <option key={brand.id} value={brand.id}>{brand.name}</option>
                      ))}
                    </Select>
                  </FormField>
                  <FormField label="Vehicle Brand" htmlFor="product-vehicle-brand">
                    <SearchableSelect
                      id="product-vehicle-brand"
                      name="rl-product-vehicle-brand"
                      placeholder="Select vehicle brand"
                      value={draft.vehicle_brand_id}
                      options={vehicleBrandOptions}
                      fallbackValue={otherVehicleBrandId}
                      onChange={(value) => setDraft({ ...draft, vehicle_brand_id: value })}
                    />
                  </FormField>
                </div>

                <FormField label="Model Name" htmlFor="product-title" hint="Use the collector-facing display name.">
                    <Input
                      id="product-title"
                      name="rl-product-title"
                      placeholder="Nissan Skyline R34 Z Tune"
                      autoComplete="off"
                      value={draft.name}
                      onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    />
                </FormField>

                <div className="grid gap-3 sm:grid-cols-2">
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
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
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

                <div className="rounded-md border border-white/[0.08] bg-[#0c0d10]/70 p-3">
                  {editingProduct?.images.length ? (
                    <div className="mb-3 space-y-2">
                      <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Current images</p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {editingProduct.images.slice(0, 5).map((image, index) => (
                        <div key={image.id} className="min-w-0 rounded-md border border-border bg-[#111318] p-2">
                          <div className="aspect-square overflow-hidden rounded-md bg-muted">
                            <img src={imageUrl(image.url)} alt={image.alt_text} className="h-full w-full object-cover" />
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-1">
                            <span className="truncate text-[11px] text-muted-foreground">Image {index + 1}</span>
                            <div className="flex shrink-0 gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                disabled={index === 0 || reorderImages.isPending}
                                onClick={() => moveExistingImage(editingProduct, image.id, -1)}
                                aria-label="Move image earlier"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                disabled={index === editingProduct.images.length - 1 || reorderImages.isPending}
                                onClick={() => moveExistingImage(editingProduct, image.id, 1)}
                                aria-label="Move image later"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                disabled={deleteImage.isPending}
                                onClick={() => deleteImage.mutate({ productId: editingProduct.id, imageId: image.id })}
                                aria-label="Delete image"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Product images</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {editingProduct ? `${editingProduct.images.length + selectedImages.length}/5 images` : `${selectedImages.length}/5 images selected`}
                      </p>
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
                      disabled={(editingProduct?.images.length ?? 0) + selectedImages.length >= 5 || createProduct.isPending || updateProduct.isPending}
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
                  <p className="mt-2 text-xs text-muted-foreground">JPG, PNG, or WebP. Maximum 10MB each.</p>
                  {imageNotice ? <p className="mt-2 text-xs text-accent">{imageNotice}</p> : null}
                </div>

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
                <p className="text-sm text-destructive">Image upload failed. Use JPG, PNG, or WebP under 10MB.</p>
              ) : null}
            </CardContent>
          </Card>
          </div>
          ) : null}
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
