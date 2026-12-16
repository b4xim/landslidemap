import React from "react";

type Variant = "primary" | "accent" | "secondary" | "outline" | "danger" | "ghost";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-[#070b18] text-white border border-[#070b18] hover:bg-[#162759] hover:border-[#162759] shadow-xs disabled:bg-[#94a3b8] disabled:border-[#94a3b8]",
  accent:
    "bg-[#25439a] text-white border border-[#25439a] hover:bg-[#1b3378] shadow-xs",
  secondary:
    "bg-[#edf1fc] text-[#0b1739] border border-[#cfd8f3] hover:bg-[#dfe6fa]",
  outline:
    "bg-white text-[#090d1a] border border-[#cbd5e1] hover:bg-[#f5f7fc] hover:border-[#94a3b8]",
  danger:
    "bg-[#dc2626] text-white border border-[#dc2626] hover:bg-[#b91c1c]",
  ghost:
    "bg-transparent text-[#475569] border border-transparent hover:bg-[#edf1fc] hover:text-[#090d1a]",
};

const sizeClasses: Record<Size, string> = {
  sm: "px-3.5 py-1.5 text-xs font-medium",
  md: "px-4.5 py-2 text-sm font-medium",
  lg: "px-6 py-2.5 text-sm font-semibold",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    >
      {children}
    </button>
  );
}
