import type { CatalogItem, Product } from "../../lib/types";

export const brands: CatalogItem[] = [
  { id: "brand-mini-gt", name: "MINI GT", slug: "mini-gt", is_active: true },
  { id: "brand-tarmac", name: "Tarmac Works", slug: "tarmac-works", is_active: true },
  { id: "brand-inno64", name: "Inno64", slug: "inno64", is_active: true },
  { id: "brand-autoart", name: "AutoArt", slug: "autoart", is_active: true },
  { id: "brand-kaido", name: "Kaido House", slug: "kaido-house", is_active: true }
];

export const scales: CatalogItem[] = [
  { id: "scale-164", name: "1:64", slug: "1-64", is_active: true },
  { id: "scale-143", name: "1:43", slug: "1-43", is_active: true },
  { id: "scale-118", name: "1:18", slug: "1-18", is_active: true }
];

export const vehicleBrands: CatalogItem[] = [
  { id: "vehicle-nissan", name: "Nissan", slug: "nissan", is_active: true },
  { id: "vehicle-datsun", name: "Datsun", slug: "datsun", is_active: true },
  { id: "vehicle-porsche", name: "Porsche", slug: "porsche", is_active: true }
];

export const tags: CatalogItem[] = [
  { id: "tag-jdm", name: "JDM", slug: "jdm", is_active: true },
  { id: "tag-r34", name: "R34", slug: "r34", is_active: true },
  { id: "tag-porsche", name: "Porsche", slug: "porsche", is_active: true },
  { id: "tag-limited", name: "Limited", slug: "limited", is_active: true }
];

export const products: Product[] = [
  {
    id: "p-r34",
    created_at: "2026-05-20T17:00:00Z",
    name: "MINI GT Nissan Skyline GT-R R34 Bayside Blue",
    slug: "mini-gt-nissan-skyline-r34-bayside-blue",
    description:
      "Premium 1:64 Skyline GT-R R34 with crisp stance, collector packaging, and accurate detailing.",
    price: "1499.00",
    quantity_remaining: 8,
    condition: "Mint card",
    opening_parts_info: "Sealed body",
    seller_internal_tag: "APX-R34-001",
    like_count: 12,
    is_featured: true,
    is_active: true,
    brand: brands[0],
    vehicle_brand: vehicleBrands[0],
    scale: scales[0],
    tags: [tags[0], tags[1], tags[3]],
    images: [
      {
        id: "img-r34",
        url: "/assets/diecast-r34.png",
        alt_text: "Blue diecast sports car",
        sort_order: 0
      }
    ]
  },
  {
    id: "p-kaido",
    created_at: "2026-05-19T17:00:00Z",
    name: "Kaido House Datsun 510 Wagon",
    slug: "kaido-house-datsun-510-wagon",
    description: "Premium Kaido House wagon with display packaging, metal base, and collector-grade finish.",
    price: "1899.00",
    quantity_remaining: 5,
    condition: "New boxed",
    opening_parts_info: "Opening hood",
    seller_internal_tag: "APX-KH-510",
    like_count: 8,
    is_featured: true,
    is_active: true,
    brand: brands[4],
    vehicle_brand: vehicleBrands[1],
    scale: scales[0],
    tags: [tags[0], tags[3]],
    images: [
      {
        id: "img-kaido",
        url: "/assets/diecast-kaido.png",
        alt_text: "Classic collector car",
        sort_order: 0
      }
    ]
  },
  {
    id: "p-911",
    created_at: "2026-05-18T17:00:00Z",
    name: "Tarmac Works Porsche 911 GT3 RS",
    slug: "tarmac-works-porsche-911-gt3-rs",
    description: "Track-focused Porsche miniature with race-bred stance and premium boxed presentation.",
    price: "1299.00",
    quantity_remaining: 3,
    condition: "New boxed",
    opening_parts_info: "Fixed body",
    seller_internal_tag: "APX-POR-014",
    like_count: 5,
    is_featured: true,
    is_active: true,
    brand: brands[1],
    vehicle_brand: vehicleBrands[2],
    scale: scales[0],
    tags: [tags[2], tags[3]],
    images: [
      {
        id: "img-911",
        url: "/assets/diecast-porsche.png",
        alt_text: "Silver sports car model",
        sort_order: 0
      }
    ]
  },
  {
    id: "p-lb",
    created_at: "2026-05-17T17:00:00Z",
    name: "Inno64 Liberty Walk Nissan Silvia S15",
    slug: "inno64-liberty-walk-nissan-silvia-s15",
    description: "Widebody Silvia with display-ready paintwork, low stance, and limited collector run.",
    price: "1699.00",
    quantity_remaining: 0,
    condition: "Mint card",
    opening_parts_info: "Sealed body",
    seller_internal_tag: "APX-S15-009",
    like_count: 3,
    is_featured: false,
    is_active: true,
    brand: brands[2],
    vehicle_brand: vehicleBrands[0],
    scale: scales[0],
    tags: [tags[0], tags[3]],
    images: [
      {
        id: "img-s15",
        url: "/assets/diecast-s15.png",
        alt_text: "White performance car",
        sort_order: 0
      }
    ]
  }
];
