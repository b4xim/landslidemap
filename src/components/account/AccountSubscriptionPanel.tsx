"use client";

import React, { useCallback, useEffect, useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { CreditCard, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

interface BillingPayload {
  access: {
    hasAccess: boolean;
    accessSource: string;
    statusLabel: string;
    expiresAt: string | null;
    activeSubscriptionId: string | null;
    razorpaySubscriptionId: string | null;
    cancelAtCycleEnd: boolean;
  };
  subscriptions: Array<{
    id: string;
    razorpaySubscriptionId: string | null;
    status: string;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    cancelAtCycleEnd: boolean;
    createdAt: string;
  }>;
  manualGrants: Array<{
    id: string;
    startsAt: string;
    expiresAt: string;
    status: string;
    reason: string;
  }>;
  plan: {
    name: string;
    pricePaise: number;
    currency: string;
    billingCycle: string;
  } | null;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function AccountSubscriptionPanel() {
  const router = useRouter();
  const [data, setData] = useState<BillingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadBilling = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/user/billing");
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  async function handleSubscribe() {
    setBusy(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/billing/subscription", { method: "POST" });
      const payload = await res.json();

      if (!res.ok) {
        setFeedback({ type: "error", text: payload.error || "Could not start Razorpay checkout." });
        return;
      }

      if (!window.Razorpay) {
        setFeedback({
          type: "error",
          text: "Razorpay Checkout script failed to load. Check network connectivity.",
        });
        return;
      }

      const rzp = new window.Razorpay({
        key: payload.razorpayKeyId,
        subscription_id: payload.razorpaySubscriptionId,
        name: "Landslide Map",
        description: `${payload.planName} — ₹1,999/month`,
        prefill: payload.prefill,
        theme: { color: "#25439a" },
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
            setFeedback({
              type: "error",
              text: verifyData.error || "Payment verification failed on server.",
            });
          } else {
            setFeedback({
              type: "success",
              text: "Subscription verified and activated. All 14 Kerala districts are now unlocked.",
            });
            await loadBilling();
            router.refresh();
          }
        },
      });

      rzp.open();
    } catch {
      setFeedback({ type: "error", text: "Unable to initiate checkout." });
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel(subscriptionId: string) {
    if (
      !confirm(
        "Cancel recurring auto-renewal? Your map access remains active until the end of your paid cycle."
      )
    ) {
      return;
    }
    setBusy(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/billing/subscription", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId, cancelAtCycleEnd: true }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: payload.error || "Could not cancel subscription." });
      } else {
        setFeedback({
          type: "success",
          text: "Auto-renewal cancelled. Your access remains active through the end of the current paid period.",
        });
        await loadBilling();
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />

      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-[#bbf7d0] bg-[#ecfdf3] text-[#14532d]"
              : "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Primary Subscription Card */}
      <div className="rounded-2xl border border-[#e2e7f5] bg-orbit-card-wash p-6 shadow-xs">
        {loading || !data ? (
          <p className="text-sm text-[#64748b]">Loading subscription details...</p>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e2e7f5] pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[#25439a]" />
                  <p className="font-mono-gis text-xs uppercase tracking-wider text-[#25439a]">
                    {data.plan?.name || "Landslide Map Premium"}
                  </p>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                  <Badge tone={data.access.hasAccess ? "success" : "warning"}>
                    {data.access.statusLabel}
                  </Badge>
                  <span className="font-mono-gis text-xs text-[#475569]">
                    ₹1,999 / month (INR) · All 14 Kerala Districts
                  </span>
                </div>
                {data.access.expiresAt && (
                  <p className="mt-2 text-xs text-[#475569]">
                    {data.access.cancelAtCycleEnd ? "Access ends on " : "Current access valid until "}
                    <span className="font-mono-gis font-semibold text-[#090d1a]">
                      {new Date(data.access.expiresAt).toLocaleDateString("en-IN")}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {!data.access.hasAccess && (
                  <button
                    type="button"
                    onClick={handleSubscribe}
                    disabled={busy}
                    className="rounded-full bg-[#25439a] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1b347a] disabled:opacity-60"
                  >
                    {busy ? "Preparing Checkout..." : "Subscribe — ₹1,999/month"}
                  </button>
                )}

                {data.access.activeSubscriptionId &&
                  data.access.accessSource === "RAZORPAY_ACTIVE" &&
                  !data.access.cancelAtCycleEnd && (
                    <button
                      type="button"
                      onClick={() => handleCancel(data.access.activeSubscriptionId!)}
                      disabled={busy}
                      className="rounded-full border border-[#cbd5e1] bg-white px-4 py-2 text-sm font-medium text-[#090d1a] transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
                    >
                      Cancel Auto-Renewal
                    </button>
                  )}
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#475569]">
              Subscription status and recurring billing are verified server-side via Razorpay. No free trial; cancellation stops future charges while keeping access until the end of your paid cycle.
            </p>
          </>
        )}
      </div>

      {/* Administrative Access Grants (if any) */}
      {data && data.manualGrants.length > 0 && (
        <div className="rounded-2xl border border-[#e2e7f5] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#25439a]" />
            <h2 className="text-base font-semibold text-[#090d1a]">Administrative Access Grants</h2>
          </div>
          <div className="mt-3 divide-y divide-[#f1f5f9] text-sm">
            {data.manualGrants.map((g) => (
              <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <Badge tone={g.status === "ACTIVE" ? "success" : "neutral"}>{g.status}</Badge>
                  <span className="ml-2 text-[#475569]">{g.reason}</span>
                </div>
                <span className="font-mono-gis text-xs text-[#64748b]">
                  Expires {new Date(g.expiresAt).toLocaleDateString("en-IN")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Razorpay Subscriptions History */}
      {data && data.subscriptions.length > 0 && (
        <div className="rounded-2xl border border-[#e2e7f5] bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-[#090d1a]">Billing Subscriptions</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-[#e2e7f5] text-[#64748b] uppercase">
                <tr>
                  <th className="py-2 pr-4">Razorpay ID</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Period End</th>
                  <th className="py-2">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {data.subscriptions.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-4 font-mono-gis">
                      {s.razorpaySubscriptionId || "—"}
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge tone={s.status === "ACTIVE" ? "success" : "neutral"}>
                        {s.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-4 font-mono-gis">
                      {s.currentPeriodEnd
                        ? new Date(s.currentPeriodEnd).toLocaleDateString("en-IN")
                        : "—"}
                    </td>
                    <td className="py-2.5 font-mono-gis">
                      {new Date(s.createdAt).toLocaleDateString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
