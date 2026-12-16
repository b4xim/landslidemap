import React from "react";

export function TopoBackground({
  className = "",
  dark = false,
}: {
  className?: string;
  dark?: boolean;
}) {
  const strokePrimary = dark ? "#34d399" : "#164432";
  const strokeAccent = dark ? "#fb923c" : "#c2410c";

  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      viewBox="0 0 1200 600"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
    >
      <path
        d="M-80 120 C 160 60, 320 220, 560 150 C 780 85, 960 190, 1280 90"
        stroke={strokePrimary}
        strokeOpacity={dark ? "0.18" : "0.09"}
        strokeWidth="1.2"
      />
      <path
        d="M-60 185 C 180 125, 340 285, 580 215 C 800 150, 980 255, 1280 165"
        stroke={strokePrimary}
        strokeOpacity={dark ? "0.14" : "0.08"}
        strokeWidth="1.2"
      />
      <path
        d="M-40 260 C 210 195, 360 355, 610 280 C 830 215, 1000 320, 1280 245"
        stroke={strokeAccent}
        strokeOpacity={dark ? "0.18" : "0.08"}
        strokeWidth="1.2"
      />
      <path
        d="M-40 345 C 220 275, 400 420, 640 355 C 860 295, 1020 390, 1280 330"
        stroke={strokePrimary}
        strokeOpacity={dark ? "0.12" : "0.07"}
        strokeWidth="1.2"
      />
      <path
        d="M120 580 C 310 470, 480 510, 690 430 C 890 355, 1060 440, 1260 400"
        stroke={strokeAccent}
        strokeOpacity={dark ? "0.14" : "0.06"}
        strokeWidth="1.2"
      />
    </svg>
  );
}
