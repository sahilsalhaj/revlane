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
import { useAuthStore } from "../stores/auth-store";

function portalPathFor(user: User | null) {
  if (user?.role === "admin") return "/admin";
  if (user?.role === "seller") return "/seller";
  return "/";
}

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const setSession = useAuthStore((state) => state.setSession);
  const navigate = useNavigate();
  const location = useLocation();
  const next = new URLSearchParams(location.search).get("next") ?? "/";
  const login = useMutation({
    mutationFn: async () => {
      const auth = await api.login(email, password);
      const user = await api.me(auth.access_token);
      return { token: auth.access_token, user };
    },
    onSuccess: (session) => {
      setSession(session.token, session.user);
      const rolePath = portalPathFor(session.user);
      navigate(next === rolePath ? next : rolePath, { replace: true });
    }
  });

  if (token) return <Navigate to={portalPathFor(user)} replace />;

  const message =
    login.error instanceof ApiError && login.error.status === 401
      ? "Invalid email or password."
      : login.error
        ? "Login failed. Check the API server and try again."
        : null;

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
            <CardTitle className="text-2xl">Portal Login</CardTitle>
            <p className="text-sm text-muted-foreground">Use your seller or admin account.</p>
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
