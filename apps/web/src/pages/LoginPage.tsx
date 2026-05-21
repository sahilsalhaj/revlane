import { useMutation } from "@tanstack/react-query";
import { LogIn, UserPlus } from "lucide-react";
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
  const [sellerMode, setSellerMode] = useState<"login" | "signup">("login");
  const [signupDraft, setSignupDraft] = useState({
    shop_name: "",
    email: "",
    password: "",
    confirm_password: "",
    phone_number: "",
    location: ""
  });
  const [signupValidation, setSignupValidation] = useState<string | null>(null);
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
  const sellerSignup = useMutation({
    mutationFn: () => api.sellerSignup(signupDraft),
    onSuccess: () => setSignupValidation(null)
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
  const signupMessage =
    signupValidation ??
    (sellerSignup.error instanceof ApiError && sellerSignup.error.status === 409
      ? "A seller application already exists for this email."
      : sellerSignup.error
        ? "Application could not be submitted. Check the fields and try again."
        : null);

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
            {expectedRole === "seller" ? (
              <div className="mb-4 grid grid-cols-2 gap-2 rounded-md border border-border bg-[#0c0d10] p-1">
                <button
                  type="button"
                  className={`h-9 rounded-md text-sm font-medium transition ${sellerMode === "login" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  onClick={() => setSellerMode("login")}
                >
                  Login
                </button>
                <button
                  type="button"
                  className={`h-9 rounded-md text-sm font-medium transition ${sellerMode === "signup" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  onClick={() => setSellerMode("signup")}
                >
                  Signup
                </button>
              </div>
            ) : null}

            {expectedRole === "seller" && sellerMode === "signup" ? (
              sellerSignup.data ? (
                <div className="space-y-3 rounded-md border border-white/[0.08] bg-[#0c0d10] p-4">
                  <p className="font-medium">Seller application submitted</p>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Your seller account is pending approval. You can login with the password you created, but dashboard access starts after admin approval.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      setSellerMode("login");
                      setEmail(signupDraft.email);
                      setPassword(signupDraft.password);
                    }}
                  >
                    Back to Login
                  </Button>
                </div>
              ) : (
                <form
                  className="space-y-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (signupDraft.password.length < 8) {
                      setSignupValidation("Password must be at least 8 characters.");
                      return;
                    }
                    if (signupDraft.password !== signupDraft.confirm_password) {
                      setSignupValidation("Passwords do not match.");
                      return;
                    }
                    setSignupValidation(null);
                    sellerSignup.mutate();
                  }}
                >
                  <label className="block space-y-1.5" htmlFor="seller-shop-name">
                    <span className="text-sm font-medium">Shop name</span>
                    <Input
                      id="seller-shop-name"
                      name="shop_name"
                      autoComplete="organization"
                      required
                      value={signupDraft.shop_name}
                      onChange={(event) => setSignupDraft({ ...signupDraft, shop_name: event.target.value })}
                    />
                  </label>
                  <label className="block space-y-1.5" htmlFor="seller-signup-email">
                    <span className="text-sm font-medium">Email</span>
                    <Input
                      id="seller-signup-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      value={signupDraft.email}
                      onChange={(event) => setSignupDraft({ ...signupDraft, email: event.target.value })}
                    />
                  </label>
                  <label className="block space-y-1.5" htmlFor="seller-signup-password">
                    <span className="text-sm font-medium">Password</span>
                    <Input
                      id="seller-signup-password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={signupDraft.password}
                      onChange={(event) => setSignupDraft({ ...signupDraft, password: event.target.value })}
                    />
                  </label>
                  <label className="block space-y-1.5" htmlFor="seller-confirm-password">
                    <span className="text-sm font-medium">Confirm password</span>
                    <Input
                      id="seller-confirm-password"
                      name="confirm_password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={signupDraft.confirm_password}
                      onChange={(event) => setSignupDraft({ ...signupDraft, confirm_password: event.target.value })}
                    />
                  </label>
                  <label className="block space-y-1.5" htmlFor="seller-phone">
                    <span className="text-sm font-medium">Phone number</span>
                    <Input
                      id="seller-phone"
                      name="phone_number"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      value={signupDraft.phone_number}
                      onChange={(event) => setSignupDraft({ ...signupDraft, phone_number: event.target.value })}
                    />
                  </label>
                  <label className="block space-y-1.5" htmlFor="seller-location">
                    <span className="text-sm font-medium">Location</span>
                    <Input
                      id="seller-location"
                      name="location"
                      autoComplete="address-level2"
                      required
                      value={signupDraft.location}
                      onChange={(event) => setSignupDraft({ ...signupDraft, location: event.target.value })}
                    />
                  </label>
                  {signupMessage ? <p className="text-sm text-destructive">{signupMessage}</p> : null}
                  <Button className="w-full" disabled={sellerSignup.isPending}>
                    <UserPlus className="h-4 w-4" />
                    Submit Application
                  </Button>
                </form>
              )
            ) : (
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
            )}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
