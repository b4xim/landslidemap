"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { GoogleAuthButton } from "@/components/ui/GoogleAuthButton";

const DISTRICTS = [
  "Thiruvananthapuram",
  "Kollam",
  "Pathanamthitta",
  "Alappuzha",
  "Kottayam",
  "Idukki",
  "Ernakulam",
  "Thrissur",
  "Palakkad",
  "Malappuram",
  "Kozhikode",
  "Wayanad",
  "Kannur",
  "Kasaragod",
];

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [districtInterest, setDistrictInterest] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          phone: phone || undefined,
          districtInterest: districtInterest || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }

      router.push("/map");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-white/15 bg-white p-8 shadow-2xl">
      <p className="font-mono-gis text-xs uppercase tracking-wider text-[#25439a]">
        Subscriber Registration
      </p>
      <h1 className="mt-1 text-2xl font-medium tracking-tight text-[#090d1a]">Create your account</h1>
      <p className="mt-1.5 text-xs text-[#475569]">
        Plan: Landslide Map Premium — ₹1,999/month (all 14 districts).
      </p>

      {error && (
        <div className="mt-4 rounded-[4px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-sm text-[#991b1b]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
            Full Name
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
          />
        </div>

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
          <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
            Password
          </label>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-[#66737e]">
            Minimum 8 characters including letters and numbers.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
              Phone (Optional)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
              Primary District
            </label>
            <select
              value={districtInterest}
              onChange={(e) => setDistrictInterest(e.target.value)}
              className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] bg-white px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
            >
              <option value="">Select district</option>
              {DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Creating account..." : "Create Account"}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-[#64748b]">
        <div className="h-px flex-1 bg-[#e2e7f5]" />
        <span>OR</span>
        <div className="h-px flex-1 bg-[#e2e7f5]" />
      </div>

      <GoogleAuthButton label="Sign up with Google" />

      <p className="mt-6 text-center text-xs text-[#475569]">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-[#25439a] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
