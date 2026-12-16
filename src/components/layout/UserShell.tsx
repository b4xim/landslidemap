"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Compass,
  CreditCard,
  Globe2,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Receipt,
  Shield,
  User,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/maps", label: "Explore Maps", icon: MapIcon },
  { href: "/dashboard/viewer", label: "GIS Map Viewer", icon: Globe2 },
  { href: "/dashboard/subscription", label: "My Subscription", icon: CreditCard },
  { href: "/dashboard/payments", label: "Payment History", icon: Receipt },
  { href: "/dashboard/profile", label: "Profile", icon: User },
  { href: "/dashboard/support", label: "Support", icon: HelpCircle },
];

export function UserShell({
  user,
  hasAccess,
  children,
}: {
  user: { fullName: string; email: string; roleCode: string };
  hasAccess: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = user.roleCode === "ADMIN" || user.roleCode === "SUPER_ADMIN";

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0f2e22] text-white">
      <div>
        <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
          <Link href="/" className="flex items-center gap-2 text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-[5px] bg-[#164432] border border-[#2d6a4f]">
              <Compass className="h-4 w-4 text-[#fbbf24]" />
            </span>
            <span className="text-sm font-semibold">Landslide Map</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-white/70 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-white/10 px-4 py-3 text-xs">
          <p className="truncate font-semibold text-white">{user.fullName}</p>
          <p className="truncate text-[#94a3b8]">{user.email}</p>
          <p className="mt-1.5 font-mono-gis text-[11px] uppercase">
            {hasAccess ? (
              <span className="text-[#4ade80]">● Active Access</span>
            ) : (
              <span className="text-[#fbbf24]">○ Inactive Plan</span>
            )}
          </p>
        </div>

        <nav className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-[6px] px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#c2410c] text-white"
                    : "text-[#cbd5e1] hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-1 border-t border-white/10 p-3">
        {isAdmin && (
          <Link
            href="/admin"
            className="flex items-center gap-2.5 rounded-[6px] px-3 py-2 text-sm font-medium text-[#fbbf24] hover:bg-white/10"
          >
            <Shield className="h-4 w-4" />
            <span>Admin Dashboard</span>
          </Link>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-sm font-medium text-[#cbd5e1] hover:bg-red-950/60 hover:text-red-200"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#faf8f4] text-[#0f172a]">
      <aside className="hidden w-60 shrink-0 lg:block">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64">{sidebarContent}</div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-[#dde3dd] bg-white px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-[6px] border border-[#cbd5e1] p-1.5"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-[#0f2e22]">Landslide Map</span>
          <span className="w-8" />
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
