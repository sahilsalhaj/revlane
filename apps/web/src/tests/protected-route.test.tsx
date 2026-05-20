import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";

import { ProtectedRoute } from "../components/protected-route";
import { useAdminAuthStore, useSellerAuthStore } from "../stores/auth-store";

function renderWithClient(children: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>);
}

describe("ProtectedRoute", () => {
  beforeEach(() => {
    useSellerAuthStore.getState().clear();
    useAdminAuthStore.getState().clear();
  });

  it("redirects anonymous users to login", () => {
    renderWithClient(
      <MemoryRouter initialEntries={["/seller"]} future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <Routes>
          <Route path="/login" element={<div>Login page</div>} />
          <Route path="/seller" element={<ProtectedRoute role="seller"><div>Seller</div></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Login page")).toBeInTheDocument();
  });

  it("redirects users with the wrong role before portal render", () => {
    useAdminAuthStore.getState().setSession("token", {
      id: "1",
      email: "seller@example.com",
      full_name: "Seller",
      role: "seller",
      seller_status: "approved"
    });

    renderWithClient(
      <MemoryRouter initialEntries={["/admin"]} future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <Routes>
          <Route path="/login" element={<div>Login page</div>} />
          <Route path="/admin" element={<ProtectedRoute role="admin"><div>Admin</div></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Login page")).toBeInTheDocument();
  });
});
