"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Request failed.");
      } else {
        setMessage(data.message);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-[4px] border border-[#dad8d0] bg-white p-8">
      <h1 className="text-xl font-semibold text-[#141c24]">Reset your password</h1>
      <p className="mt-1.5 text-sm text-[#43505c]">
        Enter your registered email address and we will send a password reset link.
      </p>

      {error && (
        <div className="mt-4 rounded-[4px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-sm text-[#991b1b]">
          {error}
        </div>
      )}
      {message && (
        <div className="mt-4 rounded-[4px] border border-[#bbf7d0] bg-[#ecfdf3] px-3.5 py-2.5 text-sm text-[#14532d]">
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
            Email Address
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
          />
        </div>
        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Sending..." : "Send Reset Link"}
        </Button>
      </form>

      <p className="mt-5 text-center text-xs">
        <Link href="/login" className="text-[#143628] hover:underline">
          Back to Sign In
        </Link>
      </p>
    </div>
  );
}
