"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Lock, MapPin, Search } from "lucide-react";
import type { DistrictSummary } from "@/components/map/types";

export function ExploreMapsClient({
  districts,
  hasAccess,
}: {
  districts: DistrictSummary[];
  hasAccess: boolean;
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return districts;
    return districts.filter((d) => d.name.toLowerCase().includes(q));
  }, [districts, search]);

  return (
    <div className="space-y-5">
      {!hasAccess && (
        <div className="flex flex-col justify-between gap-4 rounded-[8px] border border-[#fcd34d] bg-[#fffbeb] p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 text-sm text-[#92400e]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Subscription Required to Open Protected Maps</p>
              <p className="text-xs">
                Landslide Map Premium (₹1,999/month) unlocks all Kerala district hazard maps.
              </p>
            </div>
          </div>
          <Link
            href="/account"
            className="shrink-0 rounded-[6px] bg-[#c2410c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9a3412]"
          >
            Subscribe Now
          </Link>
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748b]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter Kerala districts..."
          className="w-full rounded-[6px] border border-[#cbd5e1] bg-white py-2 pl-9 pr-3 text-sm focus:border-[#0f2e22] focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((d) => (
          <div
            key={d.id}
            className="flex items-center justify-between rounded-[8px] border border-[#dde3dd] border-l-4 border-l-[#0f2e22] bg-white p-4 shadow-xs"
          >
            <div className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 text-[#c2410c]" />
              <span className="font-medium text-[#0f172a]">{d.name}</span>
            </div>
            <Link
              href={`/map?district=${d.slug}`}
              className="rounded-[6px] bg-[#0f2e22] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#164432]"
            >
              Open Map
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
