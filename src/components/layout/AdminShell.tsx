"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileCode2,
  FileText,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Receipt,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  X,
} from "lucide-react";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, superAdminOnly: false },
  { href: "/admin/users", label: "Users", icon: Users, superAdminOnly: false },
  { href: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard, superAdminOnly: false },
  { href: "/admin/payments", label: "Payments", icon: Receipt, superAdminOnly: false },
  { href: "/admin/districts", label: "District Maps", icon: MapIcon, superAdminOnly: false },
  { href: "/admin/kml", label: "KML Management", icon: FileCode2, superAdminOnly: false },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3, superAdminOnly: true },
  { href: "/admin/content", label: "Content Management", icon: FileText, superAdminOnly: true },
  { href: "/admin/support", label: "Support", icon: HelpCircle, superAdminOnly: true },
  { href: "/admin/admins", label: "Admin Users", icon: ShieldCheck, superAdminOnly: true },
  { href: "/admin/settings", label: "Settings", icon: Settings, superAdminOnly: false },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: Activity, superAdminOnly: true },
];

export function AdminShell({
  admin,
  children,
}: {
  admin: { fullName: string; email: string; roleCode: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("lm_admin_theme");
      if (saved === "dark") setDarkMode(true);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const isSuperAdmin = admin.roleCode === "SUPER_ADMIN";
  const isRestrictedRoute =
    !isSuperAdmin &&
    ADMIN_NAV.some((item) => item.superAdminOnly && pathname.startsWith(item.href));

  useEffect(() => {
    if (isRestrictedRoute) {
      router.replace("/admin");
    }
  }, [isRestrictedRoute, router]);

  function toggleDarkMode() {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("lm_admin_theme", next ? "dark" : "light");
      } catch {
        // Ignore
      }
      return next;
    });
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const renderNav = (isCollapsed: boolean) => (
    <div className="bg-orbit-dark flex h-full flex-col justify-between border-r border-white/10 text-white">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-3.5">
          {!isCollapsed && (
            <Link href="/admin" className="flex items-center gap-2">
              <Image
                src="/images/logo-header-white.png"
                alt="Landslide Map"
                width={138}
                height={23}
                className="h-5 w-auto object-contain"
              />
              <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono-gis text-[9px] uppercase tracking-wider text-[#93c5fd]">
                Admin
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white lg:block"
            title="Toggle sidebar"
          >
            {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-full p-1 text-white/70 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!isCollapsed && (
          <div className="mx-3 my-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs">
            <p className="truncate font-medium text-white">{admin.fullName}</p>
            <p className="mt-0.5 truncate font-mono-gis text-[10px] uppercase tracking-wider text-[#93c5fd]">
              {admin.roleCode}
            </p>
          </div>
        )}

        <nav className="space-y-0.5 px-2.5">
          {ADMIN_NAV.filter((item) => admin.roleCode === "SUPER_ADMIN" || !item.superAdminOnly).map(
            (item) => {
              const Icon = item.icon;
              const active =
                item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={item.label}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? "bg-gradient-to-r from-[#25439a] to-[#3b5bdb] text-white shadow-sm"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-1 border-t border-white/10 p-2.5">
        <Link
          href="/map"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-white/70 hover:bg-white/10 hover:text-white"
        >
          <MapIcon className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Open Map Viewer</span>}
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-white/70 hover:bg-red-950/60 hover:text-red-200 cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div
      className={`flex min-h-screen bg-[#f5f7fc] text-[#090d1a] transition-colors ${
        darkMode ? "admin-dark" : ""
      }`}
    >
      <aside
        className={`sticky top-0 hidden h-dvh shrink-0 overflow-hidden transition-all lg:block ${
          collapsed ? "w-16" : "w-64"
        }`}
      >
        {renderNav(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64">{renderNav(false)}</div>
          <div className="flex-1 bg-black/50 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Straight-lined top admin bar with Dark Mode toggle */}
        <header className="admin-topbar sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#e2e7f5] bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-[#cbd5e1] p-1.5 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="font-mono-gis text-xs uppercase tracking-wider opacity-70">
              Operations Console
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-xs">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle dark mode"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-medium transition-colors ${
                darkMode
                  ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
                  : "border-[#cbd5e1] bg-[#f5f7fc] text-[#090d1a] hover:bg-[#edf1fc]"
              }`}
            >
              {darkMode ? <Sun className="h-3.5 w-3.5 text-[#fbbf24]" /> : <Moon className="h-3.5 w-3.5 text-[#25439a]" />}
              <span>{darkMode ? "Light" : "Dark"}</span>
            </button>

            <Link
              href="/admin/kml"
              className="rounded-full bg-[#25439a] px-4 py-1.5 font-semibold text-white hover:bg-[#1b3378] transition-colors"
            >
              KML Upload
            </Link>
            <Link
              href="/"
              className={`hidden rounded-full border px-3.5 py-1.5 font-medium sm:inline-flex ${
                darkMode
                  ? "border-white/20 text-white/80 hover:bg-white/10"
                  : "border-[#cbd5e1] text-[#334155] hover:bg-[#f5f7fc]"
              }`}
            >
              Public Site
            </Link>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {isRestrictedRoute ? (
            <div className="mx-auto max-w-xl rounded-2xl border border-[#e2e7f5] bg-white p-8 text-sm text-[#475569]">
              Redirecting — this section is restricted to Super Administrators.
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
