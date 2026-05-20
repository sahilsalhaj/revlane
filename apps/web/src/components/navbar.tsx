import { Search, ShoppingBag, ShieldCheck, Store } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useState } from "react";

import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useAuthStore } from "../stores/auth-store";
import { useCartLines } from "../stores/cart-store";

export function Navbar() {
  const [query, setQuery] = useState("");
  const lines = useCartLines();
  const user = useAuthStore((state) => state.user);
  const clearAuth = useAuthStore((state) => state.clear);
  const navigate = useNavigate();
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="container-pad flex h-16 items-center gap-3">
        <Link to="/" className="mr-2 whitespace-nowrap font-display text-lg font-semibold tracking-wide">
          Diecast Reserve
        </Link>
        <form
          className="hidden min-w-0 flex-1 items-center md:flex"
          onSubmit={(event) => {
            event.preventDefault();
            if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`);
          }}
        >
          <div className="relative w-full max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search Skyline R34, Porsche, 1:64"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </form>
        <nav className="ml-auto flex items-center gap-1">
          <Button asChild variant="ghost" size="sm">
            <NavLink to="/seller">
              <Store className="h-4 w-4" />
              <span className="hidden sm:inline">Seller</span>
            </NavLink>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <NavLink to="/admin">
              <ShieldCheck className="h-4 w-4" />
              <span className="hidden sm:inline">Admin</span>
            </NavLink>
          </Button>
          {user ? (
            <Button variant="ghost" size="sm" onClick={clearAuth}>
              Sign out
            </Button>
          ) : null}
          <Button asChild variant="outline" size="sm">
            <Link to="/cart" aria-label="Cart">
              <ShoppingBag className="h-4 w-4" />
              <span>{itemCount}</span>
            </Link>
          </Button>
        </nav>
      </div>
      <form
        className="container-pad pb-3 md:hidden"
        onSubmit={(event) => {
          event.preventDefault();
          if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`);
        }}
      >
        <Input
          placeholder="Search diecast models"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </form>
    </header>
  );
}
