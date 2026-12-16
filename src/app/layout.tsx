import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#07112e",
};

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
      <body className="font-sans antialiased text-[#141c24] bg-[#050914]">{children}</body>
    </html>
  );
}
