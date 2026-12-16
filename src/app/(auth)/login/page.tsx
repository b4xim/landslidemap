"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { GoogleAuthButton } from "@/components/ui/GoogleAuthButton";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  const nextParam = searchParams.get("next") || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    errorParam ? `Sign-in notice: ${errorParam.replaceAll("_", " ")}` : null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }

      const isAdminHost =
        typeof window !== "undefined" &&
        window.location.hostname.toLowerCase().startsWith("admin.");
      const isAdminUser =
        data.user?.roleCode === "ADMIN" || data.user?.roleCode === "SUPER_ADMIN";

      if (nextParam && nextParam.startsWith("/")) {
        router.push(nextParam);
      } else if (isAdminHost && isAdminUser) {
        router.push("/admin");
      } else {
        router.push("/map");
      }
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-white/15 bg-white p-8 shadow-2xl">
      <p className="font-mono-gis text-xs uppercase tracking-wider text-[#25439a]">Account Access</p>
      <h1 className="mt-1 text-2xl font-medium tracking-tight text-[#090d1a]">Sign in to Landslide Map</h1>

      {error && (
        <div className="mt-4 rounded-[4px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-sm text-[#991b1b]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
            Email Address
          </label>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
              Password
            </label>
            <Link href="/forgot-password" className="text-xs text-[#143628] hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
          />
        </div>

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Signing in..." : "Sign In"}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-[#64748b]">
        <div className="h-px flex-1 bg-[#e2e7f5]" />
        <span>OR</span>
        <div className="h-px flex-1 bg-[#e2e7f5]" />
      </div>

      <GoogleAuthButton label="Continue with Google" />

      <p className="mt-6 text-center text-xs text-[#475569]">
        New to Landslide Map?{" "}
        <Link href="/register" className="font-semibold text-[#25439a] hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#66737e]">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
