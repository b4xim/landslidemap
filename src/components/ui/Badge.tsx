import React from "react";

type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "pine";

const toneClasses: Record<Tone, string> = {
  neutral: "bg-[#f1f5f9] text-[#475569] border-[#cbd5e1]",
  success: "bg-[#dcfce7] text-[#166534] border-[#86efac]",
  warning: "bg-[#fef3c7] text-[#92400e] border-[#fcd34d]",
  danger: "bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]",
  info: "bg-[#e0e7ff] text-[#1e3a8a] border-[#a5b4fc]",
  pine: "bg-[#edf1fc] text-[#1a337a] border-[#c7d1eb]",
};

export function Badge({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-full border ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
