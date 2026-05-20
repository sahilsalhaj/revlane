import { useMutation } from "@tanstack/react-query";
import { LogIn } from "lucide-react";
import { FormEvent, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";

import { Seo } from "../components/seo";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { api, ApiError } from "../lib/api";
import type { User } from "../lib/types";
import { useAdminAuthStore, useCustomerAuthStore, useSellerAuthStore } from "../stores/auth-store";

function portalPathFor(user: User | null) {
  if (user?.role === "admin") return "/admin";
  if (user?.role === "seller") return "/seller";
  return "/";
}

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const customerToken = useCustomerAuthStore((state) => state.token);
  const customerUser = useCustomerAuthStore((state) => state.user);
  const sellerToken = useSellerAuthStore((state) => state.token);
  const sellerUser = useSellerAuthStore((state) => state.user);
  const adminToken = useAdminAuthStore((state) => state.token);
  const adminUser = useAdminAuthStore((state) => state.user);
  const setCustomerSession = useCustomerAuthStore((state) => state.setSession);
  const setSellerSession = useSellerAuthStore((state) => state.setSession);
  const setAdminSession = useAdminAuthStore((state) => state.setSession);
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const requestedRole = params.get("role") as User["role"] | null;
  const next = params.get("next") ?? "/";
  const expectedRole = requestedRole === "seller" || requestedRole === "admin" ? requestedRole : null;
  const login = useMutation({
    mutationFn: async () => {
      const auth = await api.login(email, password);
      const user = await api.me(auth.access_token);
      return { token: auth.access_token, user };
    },
    onSuccess: (session) => {
      if (session.user.role === "admin") setAdminSession(session.token, session.user);
      else if (session.user.role === "seller") setSellerSession(session.token, session.user);
      else setCustomerSession(session.token, session.user);
      const rolePath = portalPathFor(session.user);
      navigate(next === rolePath ? next : rolePath, { replace: true });
    }
  });

  if (expectedRole === "seller" && sellerToken && sellerUser?.role === "seller") return <Navigate to="/seller" replace />;
  if (expectedRole === "admin" && adminToken && adminUser?.role === "admin") return <Navigate to="/admin" replace />;
  if (!expectedRole && customerToken) return <Navigate to={portalPathFor(customerUser)} replace />;

  const message =
    login.error instanceof ApiError && login.error.status === 401
      ? "Invalid email or password."
      : login.error
        ? "Login failed. Check the API server and try again."
        : null;
  const title = expectedRole === "admin" ? "Admin Login" : expectedRole === "seller" ? "Seller Login" : "Portal Login";

  function submit(event: FormEvent) {
    event.preventDefault();
    login.mutate();
  }

  return (
    <>
      <Seo title="Login | RevLane" description="Secure seller and admin login." />
      <main className="container-pad flex min-h-[calc(100vh-64px)] items-center justify-center py-8">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-2xl">{title}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {expectedRole ? `Use your ${expectedRole} account.` : "Use your seller or admin account."}
            </p>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <label className="block space-y-1.5" htmlFor="portal-email">
                <span className="text-sm font-medium">Email</span>
                <Input
                  id="portal-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="seller@revlane.in"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
              <label className="block space-y-1.5" htmlFor="portal-password">
                <span className="text-sm font-medium">Password</span>
                <Input
                  id="portal-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
              {message ? <p className="text-sm text-destructive">{message}</p> : null}
              <Button className="w-full" disabled={login.isPending}>
                <LogIn className="h-4 w-4" />
                Sign In
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
