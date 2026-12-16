"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { SignOutButton } from "@/components/layout/SignOutButton";

const NAV_LINKS = [
  { href: "/coverage", label: "Districts" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function PublicHeaderClient({
  siteName,
  isLoggedIn,
  variant = "overlay",
}: {
  siteName: string;
  isLoggedIn: boolean;
  variant?: "overlay" | "solid";
}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isOverlay = variant === "overlay";
  const wrapperClass = isOverlay
    ? `fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled ? "px-3 pt-3 sm:px-6" : "px-0 pt-0"
      }`
    : "bg-orbit-hero sticky top-0 z-50 border-b border-white/[0.08]";

  const barClass = isOverlay
    ? scrolled
      ? "mx-auto max-w-7xl rounded-2xl border border-white/15 bg-[#060c1f]/75 px-3.5 sm:px-5 shadow-[0_14px_40px_rgba(3,7,18,0.45)] backdrop-blur-2xl transition-all duration-300"
      : "mx-auto max-w-7xl border-b border-white/[0.08] bg-transparent px-4 sm:px-6 lg:px-8 transition-all duration-300"
    : "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";

  return (
    <header className={wrapperClass}>
      <div className={barClass}>
        <div className="flex h-16 items-center justify-between gap-2 sm:gap-6">
          {/* Brand Logo */}
          <Link href="/" className="group flex min-w-0 shrink items-center text-white">
            <Image
              src="/images/logo-header-white.png"
              alt={siteName}
              width={186}
              height={31}
              priority
              className="h-5 w-auto object-contain transition-opacity group-hover:opacity-90 sm:h-7"
            />
          </Link>

          {/* Straight-lined Modern Horizontal Navigation */}
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative whitespace-nowrap rounded-lg px-3.5 py-2 text-[13px] font-medium transition-colors ${
                    active ? "text-white" : "text-white/65 hover:text-white"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-3.5 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-[#60a5fa] to-white" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Cluster */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <span className="hidden h-4 w-px bg-white/15 md:inline-block" />

            {isLoggedIn ? (
              pathname === "/map" ? (
                <>
                  <SignOutButton className="hidden whitespace-nowrap text-[13px] font-medium text-white/65 transition-colors hover:text-white sm:inline-block" />
                  <Link
                    href="/account"
                    className="group inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-white/25 bg-white/95 px-3 py-1 text-xs font-semibold text-[#060b19] shadow-[0_0_24px_rgba(96,165,250,0.28)] transition-all hover:bg-white sm:gap-1.5 sm:px-4.5 sm:py-1.5 sm:text-[13px]"
                  >
                    Account
                    <ArrowUpRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:h-3.5 sm:w-3.5" />
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/account"
                    className="hidden whitespace-nowrap text-[13px] font-medium text-white/75 transition-colors hover:text-white sm:inline-block"
                  >
                    Account
                  </Link>
                  <SignOutButton className="hidden whitespace-nowrap text-[13px] font-medium text-white/55 transition-colors hover:text-white sm:inline-block" />
                  <Link
                    href="/map"
                    className="group inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-white/25 bg-white/95 px-3 py-1 text-xs font-semibold text-[#060b19] shadow-[0_0_24px_rgba(96,165,250,0.28)] transition-all hover:bg-white sm:gap-1.5 sm:px-4.5 sm:py-1.5 sm:text-[13px]"
                  >
                    Open Map
                    <ArrowUpRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:h-3.5 sm:w-3.5" />
                  </Link>
                </>
              )
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden whitespace-nowrap text-[13px] font-medium text-white/75 transition-colors hover:text-white sm:inline-block"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="group inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-white/25 bg-white/95 px-3 py-1 text-xs font-semibold text-[#060b19] shadow-[0_0_24px_rgba(96,165,250,0.28)] transition-all hover:bg-white sm:gap-1.5 sm:px-4.5 sm:py-1.5 sm:text-[13px]"
                >
                  Get Access
                  <ArrowUpRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:h-3.5 sm:w-3.5" />
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle menu"
              className="rounded-xl border border-white/15 bg-white/[0.06] p-2 text-white backdrop-blur-md md:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown */}
        {mobileOpen && (
          <div className="mb-3 rounded-2xl border border-white/15 bg-[#081026]/95 p-3 backdrop-blur-2xl md:hidden">
            <div className="flex flex-col gap-1 text-sm">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2 text-white/80 hover:bg-white/10 hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
              {isLoggedIn ? (
                <>
                  <Link
                    href="/account"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl px-3 py-2 text-white/80 hover:bg-white/10"
                  >
                    Account &amp; Billing
                  </Link>
                  <SignOutButton className="rounded-xl px-3 py-2 text-left text-[#fca5a5] hover:bg-white/10" />
                </>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2 text-white/80 hover:bg-white/10"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
