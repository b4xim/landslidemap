"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";

function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not reset password.");
      } else {
        setDone(true);
      }
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-[4px] border border-[#dad8d0] bg-white p-8">
      <h1 className="text-xl font-semibold text-[#141c24]">Choose a new password</h1>

      {done ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-[4px] border border-[#bbf7d0] bg-[#ecfdf3] px-4 py-3 text-sm text-[#14532d]">
            Your password has been updated. All previous sessions were signed out.
          </div>
          <Link href="/login" className="inline-block text-sm font-medium text-[#143628] underline">
            Sign in with new password →
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-[4px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-sm text-[#991b1b]">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
              New Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
            />
          </div>
          <Button type="submit" disabled={loading || !token} className="w-full">
            {loading ? "Updating..." : "Update Password"}
          </Button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#66737e]">Loading...</div>}>
      <ResetForm />
    </Suspense>
  );
}
