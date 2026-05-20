export type CatalogItem = {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
};

export type ProductImage = {
  id: string;
  url: string;
  alt_text: string;
  sort_order: number;
};

export type Product = {
  id: string;
  created_at: string;
  name: string;
  slug: string;
  description: string;
  price: string;
  quantity_remaining: number;
  condition: string;
  opening_parts_info: string | null;
  seller_internal_tag: string | null;
  like_count: number;
  is_featured: boolean;
  is_active: boolean;
  brand: CatalogItem;
  vehicle_brand: CatalogItem;
  scale: CatalogItem;
  tags: CatalogItem[];
  images: ProductImage[];
};

export type ProductListResponse = {
  items: Product[];
  total: number;
};

export type ProductLikeResponse = {
  product_id: string;
  like_count: number;
  liked: boolean;
};

export type CartLine = {
  product: Product;
  quantity: number;
};

export type User = {
  id: string;
  email: string;
  full_name: string;
  role: "customer" | "seller" | "admin";
  seller_status: "pending" | "approved" | "rejected";
};

export type TokenResponse = {
  access_token: string;
  token_type: "bearer";
};

export type Seller = {
  id: string;
  email: string;
  full_name: string;
  seller_status: "pending" | "approved" | "rejected";
  is_active: boolean;
};

export type Analytics = {
  sellers: number;
  pending_sellers: number;
  products: number;
  active_products: number;
  total_stock: number;
};

export type SiteSettings = {
  whatsapp_number: string;
  whatsapp_message_template: string;
};
