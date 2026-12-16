"use client";

import React, { useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/Button";

const BENEFITS = [
  "Access to all 14 Kerala district hazard maps",
  "Interactive GIS map viewer with satellite & standard layers",
  "Location search by town, village, address & coordinates",
  "My Location GPS positioning & polygon inspection",
  "Dataset updates included automatically",
];

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function SubscribeInlineCard() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubscribe() {
    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/billing/subscription", { method: "POST" });
      const payload = await res.json();

      if (!res.ok) {
        setError(payload.error || "Could not initiate Razorpay checkout.");
        return;
      }

      if (!window.Razorpay) {
        setError("Razorpay Checkout failed to load. Please refresh and try again.");
        return;
      }

      const rzp = new window.Razorpay({
        key: payload.razorpayKeyId,
        subscription_id: payload.razorpaySubscriptionId,
        name: "Landslide Map",
        description: `${payload.planName} — ₹1,999/month`,
        prefill: payload.prefill,
        theme: { color: "#0b1739" },
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_subscription_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/billing/subscription", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          const verifyData = await verifyRes.json();
          if (!verifyRes.ok) {
            setError(verifyData.error || "Payment verification failed on server.");
          } else {
            router.refresh();
          }
        },
      });

      rzp.open();
    } catch {
      setError("Network error starting checkout.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <div className="overflow-hidden rounded-2xl border border-[#cfd8f3] bg-white shadow-sm">
        <div className="bg-orbit-hero px-8 py-6 text-white">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#93c5fd]">
            <Lock className="h-4 w-4" />
            Subscription Required
          </div>
          <h1 className="mt-2 text-2xl font-medium">Unlock the Interactive Kerala GIS Map</h1>
          <p className="mt-1 text-sm text-white/75">
            An active Landslide Map Premium subscription is required to view district hazard overlays.
          </p>
        </div>

        <div className="p-8">
          <div className="flex items-baseline justify-between border-b border-[#e2e7f5] pb-4">
            <span className="text-sm font-semibold text-[#090d1a]">Landslide Map Premium</span>
            <span className="text-3xl font-semibold tracking-[-0.04em] tabular-nums text-[#090d1a]">
              ₹1,999 <span className="text-xs font-medium tracking-normal text-[#64748b]">/ month</span>
            </span>
          </div>

          <ul className="mt-5 space-y-2.5 text-sm text-[#334155]">
            {BENEFITS.map((b) => (
              <li key={b} className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0 text-[#25439a]" />
                <span>{b}</span>
              </li>
            ))}
          </ul>

          {error && (
            <div className="mt-5 rounded-xl border border-[#fca5a5] bg-[#fee2e2] px-4 py-3 text-sm text-[#991b1b]">
              {error}
            </div>
          )}

          <div className="mt-7 flex flex-wrap gap-3">
            <Button variant="primary" size="lg" onClick={handleSubscribe} disabled={busy}>
              {busy ? "Preparing Checkout..." : "Subscribe — ₹1,999/month"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
