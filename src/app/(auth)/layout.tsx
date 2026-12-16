import React from "react";
import Link from "next/link";
import Image from "next/image";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-orbit-hero flex min-h-screen flex-col text-[#090d1a]">
      <header className="border-b border-white/10 bg-[#060b19]/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center">
            <Image
              src="/images/logo-header-white.png"
              alt="Landslide Map"
              width={168}
              height={28}
              priority
              className="h-7 w-auto object-contain"
            />
          </Link>
          <Link href="/" className="text-xs font-medium text-white/75 hover:text-white">
            Back to homepage
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-12">{children}</main>
    </div>
  );
}
