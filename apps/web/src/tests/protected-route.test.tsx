import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

  afterEach(() => {
    vi.restoreAllMocks();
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

  it("shows pending approval messaging instead of rendering the seller portal", async () => {
    useSellerAuthStore.getState().setSession("token", {
      id: "1",
      email: "seller@example.com",
      full_name: "Seller",
      role: "seller",
      seller_status: "pending"
    });
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: "1",
        email: "seller@example.com",
        full_name: "Seller",
        role: "seller",
        seller_status: "pending"
      })
    } as Response);

    renderWithClient(
      <MemoryRouter initialEntries={["/seller"]} future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <Routes>
          <Route path="/login" element={<div>Login page</div>} />
          <Route path="/seller" element={<ProtectedRoute role="seller"><div>Seller portal</div></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText("Your seller account is pending approval.")).toBeInTheDocument());
    expect(screen.queryByText("Seller portal")).not.toBeInTheDocument();
  });
});
