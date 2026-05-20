import type { CatalogItem } from "../lib/types";
import { Input } from "./ui/input";
import { Select } from "./ui/select";

type FilterBarProps = {
  brands: CatalogItem[];
  scales: CatalogItem[];
  tags: CatalogItem[];
  filters: {
    brand: string;
    scale: string;
    condition: string;
    tag: string;
    stock: string;
    maxPrice: string;
  };
  onChange: (filters: FilterBarProps["filters"]) => void;
};

export function FilterBar({ brands, scales, tags, filters, onChange }: FilterBarProps) {
  const update = (key: keyof FilterBarProps["filters"], value: string) =>
    onChange({ ...filters, [key]: value });

  return (
    <div className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-6">
      <Select value={filters.brand} onChange={(event) => update("brand", event.target.value)}>
        <option value="">Brand</option>
        {brands.map((brand) => (
          <option key={brand.id} value={brand.slug}>
            {brand.name}
          </option>
        ))}
      </Select>
      <Select value={filters.scale} onChange={(event) => update("scale", event.target.value)}>
        <option value="">Scale</option>
        {scales.map((scale) => (
          <option key={scale.id} value={scale.slug}>
            {scale.name}
          </option>
        ))}
      </Select>
      <Select value={filters.tag} onChange={(event) => update("tag", event.target.value)}>
        <option value="">Tag</option>
        {tags.map((tag) => (
          <option key={tag.id} value={tag.slug}>
            {tag.name}
          </option>
        ))}
      </Select>
      <Select value={filters.condition} onChange={(event) => update("condition", event.target.value)}>
        <option value="">Condition</option>
        <option value="Mint card">Mint card</option>
        <option value="New boxed">New boxed</option>
        <option value="Loose">Loose</option>
      </Select>
      <Select value={filters.stock} onChange={(event) => update("stock", event.target.value)}>
        <option value="">Stock</option>
        <option value="true">In stock</option>
        <option value="false">Sold out</option>
      </Select>
      <Input
        inputMode="numeric"
        placeholder="Max price"
        value={filters.maxPrice}
        onChange={(event) => update("maxPrice", event.target.value)}
      />
    </div>
  );
}
