import type { Product } from "./types";

const tokenPattern = /[a-z0-9]+/g;
const alphaNumPattern = /([a-z]+)([0-9]+)|([0-9]+)([a-z]+)/g;
const synonyms: Record<string, string[]> = {
  gtr: ["gt", "r", "gtr"],
  gtr34: ["gt", "r", "34", "r34"],
  r34: ["r", "34", "r34"],
  minigt: ["mini", "gt", "minigt"],
  kaidohouse: ["kaido", "house", "kaidohouse"]
};

export function normalizeQuery(value: string) {
  return (value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(tokenPattern) ?? []).join("");
}

export function tokenize(value: string) {
  const rawTokens = value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(tokenPattern) ?? [];
  const tokens = [...rawTokens];
  for (const token of rawTokens) {
    for (const match of token.matchAll(alphaNumPattern)) {
      tokens.push(...match.slice(1).filter(Boolean));
    }
  }
  tokens.push(...(synonyms[normalizeQuery(value)] ?? []));
  tokens.push(...(synonyms[rawTokens.join("")] ?? []));
  return Array.from(new Set(tokens));
}

function fieldValue(product: Product) {
  return {
    name: product.name,
    slug: product.slug,
    description: product.description,
    brand: product.brand.name,
    vehicle_brand: product.vehicle_brand.name,
    scale: product.scale.name,
    tags: product.tags.map((tag) => tag.name).join(" "),
    seller_internal_tag: product.seller_internal_tag ?? ""
  };
}

function editDistanceLimited(left: string, right: string, limit = 2) {
  if (Math.abs(left.length - right.length) > limit) return limit + 1;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= right.length; j += 1) {
      const value = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1)
      );
      current.push(value);
      rowMin = Math.min(rowMin, value);
    }
    if (rowMin > limit) return limit + 1;
    previous = current;
  }
  return previous[right.length];
}

export function scoreProduct(query: string, product: Product) {
  const normalizedQuery = normalizeQuery(query);
  if (!normalizedQuery) return 0;

  const fields = fieldValue(product);
  const all = Object.values(fields).join(" ");
  const normalizedAll = normalizeQuery(all);
  let score = 0;

  if (normalizedQuery === normalizeQuery(product.name)) score += 260;
  if (normalizedQuery === normalizeQuery(product.brand.name)) score += 180;
  if (normalizedQuery === normalizeQuery(product.vehicle_brand.name)) score += 170;
  if (product.tags.some((tag) => normalizeQuery(tag.name) === normalizedQuery)) score += 150;
  if (normalizeQuery(product.name).startsWith(normalizedQuery)) score += 120;
  if (normalizedAll.includes(normalizedQuery)) score += 95;

  const weights = {
    name: 34,
    slug: 22,
    brand: 30,
    vehicle_brand: 29,
    scale: 12,
    tags: 28,
    description: 8,
    seller_internal_tag: 14
  };
  for (const token of tokenize(query)) {
    const normalizedToken = normalizeQuery(token);
    for (const [key, value] of Object.entries(fields)) {
      const normalizedValue = normalizeQuery(value);
      const weight = weights[key as keyof typeof weights];
      const fieldTokens = tokenize(value).map(normalizeQuery);
      if (normalizedToken === normalizedValue) score += weight * 4;
      else if (fieldTokens.includes(normalizedToken)) score += weight * 3;
      else if (normalizedValue.startsWith(normalizedToken)) score += weight * 1.75;
      else if (normalizedValue.includes(normalizedToken)) score += weight;
      else if (normalizedToken.length >= 4) {
        const best = Math.min(...fieldTokens.map((fieldToken) => editDistanceLimited(normalizedToken, fieldToken)));
        if (best === 1) score += weight * 1.25;
        else if (best === 2 && normalizedToken.length >= 6) score += weight * 0.65;
      }
    }
  }

  if (product.quantity_remaining > 0) score += 4;
  return score;
}

export function searchProducts(query: string, products: Product[]) {
  return products
    .map((product) => ({ product, score: scoreProduct(query, product) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.product);
}
