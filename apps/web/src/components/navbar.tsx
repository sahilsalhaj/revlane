import { Home, Search, ShoppingBag } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useState } from "react";

import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useCustomerAuthStore } from "../stores/auth-store";
import { useCartLines, useCartStore } from "../stores/cart-store";

export function Navbar() {
  const [query, setQuery] = useState("");
  const lines = useCartLines();
  const cartBump = useCartStore((state) => state.bump);
  const user = useCustomerAuthStore((state) => state.user);
  const clearAuth = useCustomerAuthStore((state) => state.clear);
  const navigate = useNavigate();
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-background/90 shadow-[0_10px_35px_rgba(0,0,0,0.22)] backdrop-blur-xl">
      <div className="container-pad flex h-16 items-center gap-3 sm:h-[72px]">
        <Link
          to="/"
          className="group mr-1 flex min-w-0 items-center gap-3 whitespace-nowrap sm:mr-3"
          aria-label="RevLane home"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-accent/40 bg-accent/10 text-accent shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition group-hover:border-accent group-hover:bg-accent/15">
            <Home className="h-4 w-4" />
          </span>
          <span className="leading-none">
            <span className="block font-display text-base font-semibold tracking-wide text-foreground">
              RevLane
            </span>
            <span className="mt-1 hidden text-[11px] uppercase tracking-[0.22em] text-muted-foreground sm:block">
              Collector Market
            </span>
          </span>
        </Link>
        <form
          className="hidden min-w-0 flex-1 items-center md:flex"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = query.trim();
            navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
          }}
        >
          <div className="relative w-full max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              id="desktop-site-search"
              name="site-search"
              className="border-white/10 bg-muted/55 pl-9"
              placeholder="Search Skyline R34, Porsche, 1:64"
              autoComplete="off"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </form>
        <nav className="ml-auto flex items-center gap-1 sm:gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden text-muted-foreground hover:text-foreground sm:inline-flex">
            <NavLink to="/search">Browse</NavLink>
          </Button>
          {user ? (
            <Button variant="ghost" size="sm" onClick={clearAuth} className="text-muted-foreground hover:text-foreground">
              Sign out
            </Button>
          ) : null}
          <Button asChild variant="outline" size="sm" className="border-white/10 bg-muted/35 hover:border-accent/50 hover:bg-muted">
            <Link to="/cart" aria-label="Cart">
              <ShoppingBag className="h-4 w-4" />
              <span key={cartBump} className="cart-bump">{itemCount}</span>
            </Link>
          </Button>
        </nav>
      </div>
      <form
        className="container-pad pb-3 md:hidden"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = query.trim();
          navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
        }}
      >
        <Input
          id="mobile-site-search"
          name="mobile-site-search"
          className="border-white/10 bg-muted/55"
          placeholder="Search diecast models"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </form>
    </header>
  );
}
