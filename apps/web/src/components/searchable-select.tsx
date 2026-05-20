import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { cn } from "../lib/utils";

export type SearchableSelectOption = {
  value: string;
  label: string;
};

type SearchableSelectProps = {
  id: string;
  name: string;
  value: string;
  options: SearchableSelectOption[];
  placeholder: string;
  fallbackValue?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
};

function normalize(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function SearchableSelect({
  id,
  name,
  value,
  options,
  placeholder,
  fallbackValue,
  disabled,
  onChange
}: SearchableSelectProps) {
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);
  const fallbackOption = options.find((option) => option.value === fallbackValue);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(selected?.label ?? "");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) setQuery(selected?.label ?? "");
  }, [open, selected?.label]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  const visibleOptions = useMemo(() => {
    const term = normalize(query.trim());
    const matches = term
      ? options.filter((option) => normalize(option.label).includes(term))
      : options;
    if (matches.length) return matches;
    return fallbackOption ? [fallbackOption] : [];
  }, [fallbackOption, options, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  function selectOption(option: SearchableSelectOption) {
    onChange(option.value);
    setQuery(option.label);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative">
      <input type="hidden" name={name} value={value} />
      <div className="relative">
        <input
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-expanded={open}
          aria-activedescendant={open && visibleOptions[activeIndex] ? `${listboxId}-${activeIndex}` : undefined}
          className="h-10 w-full rounded-md border border-border bg-[#0c0d10] px-3 pr-10 text-sm text-foreground outline-none transition duration-200 placeholder:text-muted-foreground/70 focus:border-accent focus:ring-2 focus:ring-accent/25"
          autoComplete="off"
          autoCapitalize="none"
          disabled={disabled}
          placeholder={placeholder}
          value={query}
          onFocus={(event) => {
            setOpen(true);
            if (!value) setQuery("");
            else event.currentTarget.select();
          }}
          onBlur={() => {
            window.setTimeout(() => {
              if (!rootRef.current?.contains(document.activeElement)) setOpen(false);
            }, 0);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActiveIndex((current) => Math.min(current + 1, Math.max(visibleOptions.length - 1, 0)));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex((current) => Math.max(current - 1, 0));
            } else if (event.key === "Enter" && open && visibleOptions[activeIndex]) {
              event.preventDefault();
              selectOption(visibleOptions[activeIndex]);
            } else if (event.key === "Escape") {
              setOpen(false);
              setQuery(selected?.label ?? "");
            }
          }}
        />
        <button
          type="button"
          aria-label={`${placeholder} options`}
          className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
          disabled={disabled}
          onClick={() => {
            if (!value) setQuery("");
            setOpen((current) => !current);
          }}
        >
          <ChevronDown className={cn("h-4 w-4 transition", open ? "rotate-180" : "")} />
        </button>
      </div>
      {open ? (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-40 mt-2 max-h-64 w-full overflow-auto rounded-md border border-border bg-[#0c0d10] p-1 shadow-[0_18px_46px_rgba(0,0,0,0.42)]"
        >
          {visibleOptions.map((option, index) => (
            <button
              id={`${listboxId}-${index}`}
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              className={cn(
                "flex min-h-9 w-full items-center justify-between gap-2 rounded px-2.5 py-2 text-left text-sm transition",
                index === activeIndex ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
              )}
              onMouseEnter={() => setActiveIndex(index)}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => selectOption(option)}
            >
              <span className="truncate">{option.label}</span>
              {option.value === value ? <Check className="h-4 w-4 shrink-0 text-accent" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
