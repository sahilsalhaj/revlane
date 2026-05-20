import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";

import { ProtectedRoute } from "../components/protected-route";
import { useAuthStore } from "../stores/auth-store";

describe("ProtectedRoute", () => {
  beforeEach(() => {
    useAuthStore.getState().clear();
  });

  it("redirects anonymous users to login", () => {
    render(
      <MemoryRouter initialEntries={["/seller"]} future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <Routes>
          <Route path="/login" element={<div>Login page</div>} />
          <Route path="/seller" element={<ProtectedRoute role="seller"><div>Seller</div></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Login page")).toBeInTheDocument();
  });

  it("blocks users with the wrong role", () => {
    useAuthStore.getState().setSession("token", {
      id: "1",
      email: "seller@example.com",
      full_name: "Seller",
      role: "seller",
      seller_status: "approved"
    });

    render(
      <MemoryRouter initialEntries={["/admin"]} future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <ProtectedRoute role="admin"><div>Admin</div></ProtectedRoute>
      </MemoryRouter>
    );

    expect(screen.getByText("Access denied")).toBeInTheDocument();
  });
});
