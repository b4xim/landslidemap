"use client";

import React from "react";

interface SeriesPoint {
  date: string;
  revenueInr: number;
  registrations: number;
  activations: number;
  cancellations: number;
}

export function BarSeriesCard({
  title,
  subtitle,
  data,
  valueKey,
  color = "#25439a",
  prefix = "",
}: {
  title: string;
  subtitle: string;
  data: SeriesPoint[];
  valueKey: keyof Omit<SeriesPoint, "date">;
  color?: string;
  prefix?: string;
}) {
  const values = data.map((d) => Number(d[valueKey]) || 0);
  const max = Math.max(...values, 0);
  const total = values.reduce((a, b) => a + b, 0);

  return (
    <div className="rounded-2xl border border-[#e2e7f5] bg-white p-6 shadow-xs">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#090d1a]">{title}</h3>
          <p className="text-xs text-[#64748b]">{subtitle}</p>
        </div>
        <span className="font-mono-gis text-lg font-light text-[#090d1a]">
          {prefix}
          {total.toLocaleString("en-IN")}
        </span>
      </div>

      {max === 0 ? (
        <div className="mt-6 flex h-32 items-center justify-center rounded-xl border border-dashed border-[#cfd8f3] bg-[#f5f7fc] text-xs text-[#64748b]">
          No recorded activity in the last 14 days.
        </div>
      ) : (
        <div className="mt-6 flex h-32 items-end gap-1.5">
          {data.map((point) => {
            const v = Number(point[valueKey]) || 0;
            const heightPct = max > 0 ? Math.max(4, Math.round((v / max) * 100)) : 4;
            return (
              <div
                key={point.date}
                title={`${point.date}: ${prefix}${v.toLocaleString("en-IN")}`}
                className="flex h-full flex-1 flex-col items-center justify-end"
              >
                <div
                  className="w-full rounded-t-md transition-all"
                  style={{
                    height: `${v === 0 ? 2 : heightPct}%`,
                    backgroundColor: v === 0 ? "#edf1fc" : color,
                  }}
                />
              </div>
            );
          })}
        </div>
      )}

      {data.length > 0 && (
        <div className="mt-2.5 flex justify-between font-mono-gis text-[10px] text-[#64748b]">
          <span>{data[0].date.slice(5)}</span>
          <span>{data[data.length - 1].date.slice(5)}</span>
        </div>
      )}
    </div>
  );
}
