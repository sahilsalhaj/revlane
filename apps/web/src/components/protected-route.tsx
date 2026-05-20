import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";

import type { User } from "../lib/types";
import { useAuthStore } from "../stores/auth-store";

type ProtectedRouteProps = {
  role: User["role"];
  children: ReactNode;
};

export function ProtectedRoute({ role, children }: ProtectedRouteProps) {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  if (!token || !user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (user.role !== role) {
    return (
      <main className="container-pad flex min-h-[50vh] flex-col justify-center gap-2">
        <h1 className="text-2xl font-semibold">Access denied</h1>
        <p className="text-muted-foreground">This portal is restricted to {role} accounts.</p>
      </main>
    );
  }

  if (role === "seller" && user.seller_status !== "approved") {
    return (
      <main className="container-pad flex min-h-[50vh] flex-col justify-center gap-2">
        <h1 className="text-2xl font-semibold">Seller approval pending</h1>
        <p className="text-muted-foreground">Your seller account must be approved before managing inventory.</p>
      </main>
    );
  }

  return children;
}
