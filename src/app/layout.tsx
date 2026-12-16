import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Landslide Map — Kerala District-Wise Landslide Hazard GIS Platform",
    template: "%s | Landslide Map",
  },
  description:
    "Commercial geospatial intelligence platform providing interactive, district-wise landslide hazard zone maps for all 14 districts of Kerala.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased text-[#141c24] bg-[#f7f6f2]">{children}</body>
    </html>
  );
}
