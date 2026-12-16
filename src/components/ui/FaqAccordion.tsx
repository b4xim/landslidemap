"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openId === item.id;
        const num = String(idx + 1).padStart(2, "0");

        return (
          <div
            key={item.id}
            className={`overflow-hidden rounded-2xl border transition-all ${
              isOpen
                ? "bg-orbit-card-wash border-[#cfd8f3] shadow-xs"
                : "border-[#e2e7f5] bg-white hover:border-[#cfd8f3]"
            }`}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? null : item.id)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-4 text-left sm:gap-4 sm:px-6 sm:py-5"
            >
              <div className="flex items-start gap-3 sm:items-center sm:gap-4">
                <span className="mt-0.5 font-mono-gis text-xs font-medium text-[#25439a] sm:mt-0">
                  {num}
                </span>
                <span className="text-sm font-medium text-[#090d1a] sm:text-base">
                  {item.question}
                </span>
              </div>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-transform duration-200 sm:h-8 sm:w-8 ${
                  isOpen
                    ? "rotate-180 border-[#090d1a] bg-[#090d1a] text-white"
                    : "border-[#cbd5e1] bg-white text-[#475569]"
                }`}
              >
                <ChevronDown className="h-4 w-4" />
              </span>
            </button>

            {isOpen && (
              <div className="border-t border-[#cfd8f3]/60 px-4 pb-5 pt-3.5 sm:px-6 sm:pb-6 sm:pt-4 sm:pl-14">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#334155]">
                  {item.answer}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
