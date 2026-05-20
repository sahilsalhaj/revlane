import type { CatalogItem } from "../lib/types";
import { SearchableSelect } from "./searchable-select";
import { Select } from "./ui/select";

type FilterBarProps = {
  brands: CatalogItem[];
  vehicleBrands: CatalogItem[];
  scales: CatalogItem[];
  filters: {
    brand: string;
    vehicle_brand: string;
    scale: string;
    stock: string;
    sort: "newest" | "price-asc" | "price-desc";
  };
  onChange: (filters: FilterBarProps["filters"]) => void;
};

export function FilterBar({ brands, vehicleBrands, scales, filters, onChange }: FilterBarProps) {
  const update = (key: keyof FilterBarProps["filters"], value: string) =>
    onChange({ ...filters, [key]: value } as FilterBarProps["filters"]);
  const vehicleOptions = vehicleBrands.map((brand) => ({ value: brand.slug, label: brand.name }));

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-white/[0.08] bg-card/85 p-3 shadow-soft sm:flex-row sm:flex-wrap">
      <div className="min-w-0 flex-1 sm:min-w-[160px]">
        <Select
          id="filter-brand"
          name="filter-brand"
          autoComplete="off"
          value={filters.brand}
          onChange={(event) => update("brand", event.target.value)}
        >
          <option value="">Any Diecast Brand</option>
          {brands.map((brand) => (
            <option key={brand.id} value={brand.slug}>
              {brand.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="min-w-0 flex-1 sm:min-w-[180px]">
        <SearchableSelect
          id="filter-vehicle-brand"
          name="filter-vehicle-brand"
          placeholder="Any Vehicle Brand"
          value={filters.vehicle_brand}
          options={[{ value: "", label: "Any Vehicle Brand" }, ...vehicleOptions]}
          fallbackValue="other-brand"
          onChange={(value) => update("vehicle_brand", value)}
        />
      </div>
      <div className="min-w-0 flex-1 sm:min-w-[130px]">
        <Select
          id="filter-scale"
          name="filter-scale"
          autoComplete="off"
          value={filters.scale}
          onChange={(event) => update("scale", event.target.value)}
        >
          <option value="">Any Scale</option>
          {scales.map((scale) => (
            <option key={scale.id} value={scale.slug}>
              {scale.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="min-w-0 flex-1 sm:min-w-[130px]">
        <Select
          id="filter-stock"
          name="filter-stock"
          autoComplete="off"
          value={filters.stock}
          onChange={(event) => update("stock", event.target.value)}
        >
          <option value="">Any Stock</option>
          <option value="true">In stock</option>
          <option value="false">Sold out</option>
        </Select>
      </div>
      <div className="min-w-0 flex-1 sm:min-w-[150px]">
        <Select
          id="filter-sort"
          name="filter-sort"
          autoComplete="off"
          value={filters.sort}
          onChange={(event) => update("sort", event.target.value)}
        >
          <option value="newest">Newest</option>
          <option value="price-asc">Price low-high</option>
          <option value="price-desc">Price high-low</option>
        </Select>
      </div>
    </div>
  );
}
