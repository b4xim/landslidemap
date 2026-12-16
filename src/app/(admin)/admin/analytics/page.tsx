"use client";

import React, { useEffect, useState } from "react";
import { BarSeriesCard } from "@/components/admin/AdminCharts";

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<{
    metrics: Record<string, number>;
    series: Array<{
      date: string;
      revenueInr: number;
      registrations: number;
      activations: number;
      cancellations: number;
    }>;
  } | null>(null);

  useEffect(() => {
    fetch("/api/admin/overview")
      .then((r) => r.json())
      .then((d) => setData(d));
  }, []);

  if (!data) {
    return (
      <div className="rounded-[4px] border border-[#dad8d0] bg-white p-6 text-sm text-[#66737e]">
        Loading analytics...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="bg-orbit-hero rounded-2xl border border-white/10 p-6 text-white shadow-sm">
        <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">Telemetry</p>
        <h1 className="mt-1 text-2xl font-normal tracking-tight">Platform Analytics</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BarSeriesCard
          title="Revenue Over Time (14d)"
          subtitle="Verified captured payments in INR"
          data={data.series}
          valueKey="revenueInr"
          prefix="₹"
          color="#25439a"
        />
        <BarSeriesCard
          title="Subscriber Growth (14d)"
          subtitle="Activated monthly subscriptions"
          data={data.series}
          valueKey="activations"
          color="#4f46e5"
        />
        <BarSeriesCard
          title="New Registrations (14d)"
          subtitle="Daily registered users"
          data={data.series}
          valueKey="registrations"
          color="#0284c7"
        />
        <BarSeriesCard
          title="Cancellations (14d)"
          subtitle="Subscriptions cancelled"
          data={data.series}
          valueKey="cancellations"
          color="#dc2626"
        />
      </div>
    </div>
  );
}
