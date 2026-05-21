import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Plus, Settings, Tags, Trash2, Users } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Seo } from "../components/seo";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { api } from "../lib/api";
import { useAdminAuthStore } from "../stores/auth-store";

export function AdminPortal() {
  const [settingsDraft, setSettingsDraft] = useState({
    whatsapp_number: "",
    whatsapp_message_template: ""
  });
  const token = useAdminAuthStore((state) => state.token);
  const clearAuth = useAdminAuthStore((state) => state.clear);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const analyticsQuery = useQuery({
    queryKey: ["admin-analytics", token],
    queryFn: () => api.adminAnalytics(token!),
    enabled: Boolean(token)
  });
  const sellersQuery = useQuery({
    queryKey: ["admin-sellers", token],
    queryFn: () => api.adminSellers(token!),
    enabled: Boolean(token)
  });
  const productsQuery = useQuery({
    queryKey: ["admin-products", token],
    queryFn: () => api.adminProducts(token!),
    enabled: Boolean(token)
  });
  const settingsQuery = useQuery({
    queryKey: ["admin-settings", token],
    queryFn: () => api.adminSettings(token!),
    enabled: Boolean(token)
  });
  const approveSeller = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "approved" | "rejected" }) =>
      api.updateSellerApproval(token!, id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-sellers", token] });
      queryClient.invalidateQueries({ queryKey: ["admin-analytics", token] });
    }
  });
  const deletePendingSeller = useMutation({
    mutationFn: (id: string) => api.deletePendingSeller(token!, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-sellers", token] });
      queryClient.invalidateQueries({ queryKey: ["admin-analytics", token] });
    }
  });
  const updateSettings = useMutation({
    mutationFn: () => api.updateAdminSettings(token!, settingsDraft),
    onSuccess: (settings) => {
      setSettingsDraft(settings);
      queryClient.invalidateQueries({ queryKey: ["admin-settings", token] });
    }
  });
  const createCatalogItem = useMutation({
    mutationFn: ({ type, name }: { type: "brand" | "vehicleBrand" | "scale" | "tag"; name: string }) => {
      const payload = { name, slug: slugify(name) };
      if (type === "brand") return api.createBrand(token!, payload);
      if (type === "vehicleBrand") return api.createVehicleBrand(token!, payload);
      if (type === "scale") return api.createScale(token!, payload);
      return api.createTag(token!, payload);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: [
          variables.type === "brand"
            ? "brands"
            : variables.type === "vehicleBrand"
              ? "vehicle-brands"
              : variables.type === "scale"
                ? "scales"
                : "tags"
        ]
      });
    }
  });
  const brandsQuery = useQuery({ queryKey: ["brands"], queryFn: api.brands });
  const vehicleBrandsQuery = useQuery({ queryKey: ["vehicle-brands"], queryFn: api.vehicleBrands });
  const scalesQuery = useQuery({ queryKey: ["scales"], queryFn: api.scales });
  const tagsQuery = useQuery({ queryKey: ["tags"], queryFn: api.tags });
  const products = productsQuery.data ?? [];
  const analytics = analyticsQuery.data;
  const sellers = sellersQuery.data ?? [];

  useEffect(() => {
    if (settingsQuery.data) {
      setSettingsDraft(settingsQuery.data);
    }
  }, [settingsQuery.data]);

  return (
    <>
      <Seo
        title="Admin Portal | RevLane"
        description="Admin controls for sellers, products, collector platform taxonomy, WhatsApp configuration, and analytics."
      />
      <main className="container-pad space-y-6 py-8">
        <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl font-semibold">Admin Portal</h1>
            <p className="text-sm text-muted-foreground">Collector platform operations, taxonomy, and governance.</p>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              clearAuth();
              navigate("/login?role=admin", { replace: true });
            }}
          >
            Sign out
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <Metric icon={<Users className="h-4 w-4" />} label="Sellers" value={(analytics?.sellers ?? 0).toString()} />
          <Metric icon={<CheckCircle2 className="h-4 w-4" />} label="Products" value={(analytics?.products ?? products.length).toString()} />
          <Metric icon={<Tags className="h-4 w-4" />} label="Brands" value={(brandsQuery.data ?? []).length.toString()} />
          <Metric icon={<Settings className="h-4 w-4" />} label="Stock" value={(analytics?.total_stock ?? 0).toString()} />
        </div>

        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Card>
            <CardHeader>
              <CardTitle>Seller Approvals</CardTitle>
            </CardHeader>
            <CardContent className="max-h-96 space-y-3 overflow-y-auto pr-2">
              {sellers.map((seller) => (
                <div key={seller.id} className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
                  <div>
                    <p className="font-medium">{seller.shop_name ?? seller.full_name}</p>
                    <p className="text-sm text-muted-foreground">{seller.email}</p>
                    {seller.phone_number || seller.location ? (
                      <p className="text-xs text-muted-foreground">
                        {[seller.phone_number, seller.location].filter(Boolean).join(" / ")}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{seller.seller_status}</Badge>
                    <Button
                      size="sm"
                      disabled={approveSeller.isPending}
                      onClick={() => approveSeller.mutate({ id: seller.id, status: "approved" })}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={approveSeller.isPending}
                      onClick={() => approveSeller.mutate({ id: seller.id, status: "rejected" })}
                    >
                      Reject
                    </Button>
                    {seller.seller_status === "pending" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={deletePendingSeller.isPending}
                        onClick={() => deletePendingSeller.mutate(seller.id)}
                        aria-label={`Remove ${seller.shop_name ?? seller.full_name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
              {!sellersQuery.isLoading && sellers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No seller requests.</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>WhatsApp Format</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                id="admin-whatsapp-number"
                name="admin-whatsapp-number"
                autoComplete="off"
                value={settingsDraft.whatsapp_number}
                onChange={(event) => setSettingsDraft({ ...settingsDraft, whatsapp_number: event.target.value })}
              />
              <textarea
                id="admin-whatsapp-template"
                name="admin-whatsapp-template"
                className="min-h-36 w-full rounded-md border border-border bg-[#0c0d10] p-3 text-sm outline-none focus:border-accent"
                autoComplete="off"
                value={settingsDraft.whatsapp_message_template}
                onChange={(event) =>
                  setSettingsDraft({ ...settingsDraft, whatsapp_message_template: event.target.value })
                }
              />
              {updateSettings.error ? <p className="text-sm text-destructive">Settings could not be saved.</p> : null}
              <Button className="w-full" disabled={updateSettings.isPending} onClick={() => updateSettings.mutate()}>
                Save Settings
              </Button>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-6 lg:grid-cols-2 xl:grid-cols-4">
          <Taxonomy
            title="Diecast Brands"
            items={(brandsQuery.data ?? []).map((brand) => brand.name)}
            isSaving={createCatalogItem.isPending}
            onAdd={(name) => createCatalogItem.mutate({ type: "brand", name })}
          />
          <Taxonomy
            title="Vehicle Brands"
            items={(vehicleBrandsQuery.data ?? []).map((brand) => brand.name)}
            isSaving={createCatalogItem.isPending}
            onAdd={(name) => createCatalogItem.mutate({ type: "vehicleBrand", name })}
          />
          <Taxonomy
            title="Scales"
            items={(scalesQuery.data ?? []).map((scale) => scale.name)}
            isSaving={createCatalogItem.isPending}
            onAdd={(name) => createCatalogItem.mutate({ type: "scale", name })}
          />
          <Taxonomy
            title="Tags"
            items={(tagsQuery.data ?? []).map((tag) => tag.name)}
            isSaving={createCatalogItem.isPending}
            onAdd={(name) => createCatalogItem.mutate({ type: "tag", name })}
          />
        </section>

        <Card>
          <CardHeader>
            <CardTitle>All Products</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => (
                <article key={product.id} className="rounded-lg border border-border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{product.name}</p>
                      <p className="mt-1 truncate text-sm text-muted-foreground">
                        {product.brand.name} / {product.vehicle_brand.name} / {product.scale.name}
                      </p>
                    </div>
                    <Badge className={product.quantity_remaining <= 2 ? "shrink-0 text-accent" : "shrink-0"}>
                      {product.quantity_remaining} stock
                    </Badge>
                  </div>
                </article>
              ))}
            </div>
            {!productsQuery.isLoading && products.length === 0 ? (
              <p className="text-sm text-muted-foreground">No products found.</p>
            ) : null}
          </CardContent>
        </Card>
      </main>
    </>
  );
}

function Metric({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <Card>
      <CardHeader>
        <div className="mb-3 text-accent">{icon}</div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <CardTitle className="text-2xl">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function Taxonomy({
  title,
  items,
  isSaving,
  onAdd
}: {
  title: string;
  items: string[];
  isSaving: boolean;
  onAdd: (name: string) => void;
}) {
  const [value, setValue] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    const name = value.trim();
    if (!name) return;
    onAdd(name);
    setValue("");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <form className="flex gap-2" onSubmit={submit}>
          <Input
            id={`admin-add-${title.toLowerCase()}`}
            name={`admin-add-${title.toLowerCase()}`}
            placeholder={`New ${title.toLowerCase().replace(" brands", " brand")}`}
            autoComplete="off"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <Button type="submit" disabled={isSaving || !value.trim()}>
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <Badge key={item}>{item}</Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
