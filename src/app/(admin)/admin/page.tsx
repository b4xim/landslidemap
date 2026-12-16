"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { BarSeriesCard } from "@/components/admin/AdminCharts";

interface OverviewData {
  metrics: {
    totalUsers: number;
    activeSubscribers: number;
    activeRazorpaySubs: number;
    activeManualGrants: number;
    inactiveUsers: number;
    newRegistrations30d: number;
    monthlyRecurringRevenueInr: number;
    successfulPaymentsCount: number;
    failedPaymentsCount: number;
    cancelledSubs: number;
    publishedDistrictsCount: number;
    totalDistrictsCount: number;
  };
  series: Array<{
    date: string;
    revenueInr: number;
    registrations: number;
    activations: number;
    cancellations: number;
  }>;
  recentTransactions: Array<{
    id: string;
    razorpayPaymentId: string | null;
    amountPaise: number;
    status: string;
    createdAt: string;
    user: { email: string; profile: { fullName: string } | null };
  }>;
  recentRegistrations: Array<{
    id: string;
    email: string;
    status: string;
    createdAt: string;
    profile: { fullName: string } | null;
  }>;
  districts: Array<{ id: string; name: string; slug: string; isPublished: boolean }>;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/overview")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="rounded-2xl border border-[#e2e7f5] bg-white p-8 text-sm text-[#64748b]">
        Loading database metrics...
      </div>
    );
  }

  const m = data.metrics;

  const statTiles = [
    { label: "Total Registered Users", value: m.totalUsers.toLocaleString("en-IN"), wash: false },
    {
      label: "Active Subscribers",
      value: m.activeSubscribers.toLocaleString("en-IN"),
      sub: `${m.activeRazorpaySubs} Razorpay • ${m.activeManualGrants} Manual`,
      wash: true,
    },
    { label: "Inactive Users", value: m.inactiveUsers.toLocaleString("en-IN"), wash: false },
    { label: "New Registrations (30d)", value: m.newRegistrations30d.toLocaleString("en-IN"), wash: false },
    {
      label: "Monthly Recurring Revenue",
      value: `₹${m.monthlyRecurringRevenueInr.toLocaleString("en-IN")}`,
      sub: "Active Razorpay subscriptions",
      wash: true,
    },
    {
      label: "Payments (Success / Failed)",
      value: `${m.successfulPaymentsCount} / ${m.failedPaymentsCount}`,
      wash: false,
    },
    { label: "Cancelled Subscriptions", value: m.cancelledSubs.toLocaleString("en-IN"), wash: false },
    {
      label: "Published Districts",
      value: `${m.publishedDistrictsCount} / ${m.totalDistrictsCount}`,
      wash: false,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Dark Cobalt Executive Banner */}
      <div className="bg-orbit-hero flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 p-6 text-white shadow-sm">
        <div>
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">
            Executive Telemetry
          </p>
          <h1 className="mt-1 text-2xl font-normal tracking-tight">Platform Overview</h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/admin/kml"
            className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#060b19] hover:bg-[#e2e8f0] transition-colors"
          >
            Upload / Import KML
          </Link>
          <Link
            href="/admin/users"
            className="rounded-full border border-white/25 bg-white/10 px-5 py-2 text-xs font-medium text-white hover:bg-white/20 transition-colors"
          >
            Manage Users
          </Link>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statTiles.map((t) => (
          <div
            key={t.label}
            className={`rounded-2xl border p-5 shadow-xs ${
              t.wash
                ? "border-[#cfd8f3] bg-orbit-card-wash"
                : "border-[#e2e7f5] bg-white"
            }`}
          >
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748b]">
              {t.label}
            </p>
            <p className="mt-3 font-mono-gis text-3xl font-light tracking-tight text-[#090d1a]">
              {t.value}
            </p>
            {t.sub && <p className="mt-1.5 text-xs text-[#475569]">{t.sub}</p>}
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BarSeriesCard
          title="Revenue Over Time (14d)"
          subtitle="Captured Razorpay subscription payments"
          data={data.series}
          valueKey="revenueInr"
          prefix="₹"
          color="#25439a"
        />
        <BarSeriesCard
          title="Subscriber Activations (14d)"
          subtitle="Active subscription start events"
          data={data.series}
          valueKey="activations"
          color="#4f46e5"
        />
        <BarSeriesCard
          title="New Registrations (14d)"
          subtitle="Registered user signups"
          data={data.series}
          valueKey="registrations"
          color="#0284c7"
        />
        <BarSeriesCard
          title="Cancellations (14d)"
          subtitle="Subscription cancellations recorded"
          data={data.series}
          valueKey="cancellations"
          color="#dc2626"
        />
      </div>

      {/* Tables Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#e2e7f5] bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#090d1a]">Recent Transactions</h2>
            <Link href="/admin/payments" className="text-xs font-medium text-[#25439a] hover:underline">
              All payments →
            </Link>
          </div>
          {data.recentTransactions.length === 0 ? (
            <p className="mt-4 text-sm text-[#64748b]">No transactions recorded yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-[#f1f5f9] text-xs">
              {data.recentTransactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium text-[#090d1a]">
                      {tx.user.profile?.fullName || tx.user.email}
                    </p>
                    <p className="font-mono-gis text-[#64748b]">
                      {tx.razorpayPaymentId || tx.id}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono-gis font-semibold text-[#090d1a]">
                      ₹{(tx.amountPaise / 100).toLocaleString("en-IN")}
                    </p>
                    <Badge tone={tx.status === "CAPTURED" ? "success" : "danger"}>
                      {tx.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#e2e7f5] bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#090d1a]">Recent Registrations</h2>
            <Link href="/admin/users" className="text-xs font-medium text-[#25439a] hover:underline">
              Manage users →
            </Link>
          </div>
          {data.recentRegistrations.length === 0 ? (
            <p className="mt-4 text-sm text-[#64748b]">No registered subscribers yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-[#f1f5f9] text-xs">
              {data.recentRegistrations.map((u) => (
                <div key={u.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium text-[#090d1a]">
                      {u.profile?.fullName || u.email}
                    </p>
                    <p className="text-[#64748b]">{u.email}</p>
                  </div>
                  <span className="font-mono-gis text-[#64748b]">
                    {new Date(u.createdAt).toLocaleDateString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* District Publication Matrix */}
      <div className="rounded-2xl border border-[#e2e7f5] bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#090d1a]">Kerala Map Publication Status</h2>
          <Link href="/admin/districts" className="text-xs font-medium text-[#25439a] hover:underline">
            District matrix →
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {data.districts.map((d) => (
            <div
              key={d.id}
              className="rounded-xl border border-[#e2e7f5] bg-[#f5f7fc] p-3 text-xs"
            >
              <p className="truncate font-medium text-[#090d1a]">{d.name}</p>
              <p className="mt-1.5">
                <Badge tone={d.isPublished ? "success" : "neutral"}>
                  {d.isPublished ? "Published" : "Pending"}
                </Badge>
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
