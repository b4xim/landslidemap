import Link from "next/link";
import Image from "next/image";
import { ShieldAlert } from "lucide-react";
import { isMaintenanceModeEnabled } from "@/services/settings";

export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const maintenance = await isMaintenanceModeEnabled();

  return (
    <main className="bg-orbit-hero flex min-h-screen flex-col items-center justify-center px-4 text-white">
      <div className="w-full max-w-lg rounded-2xl border border-[#4f74e3]/35 bg-[#081230]/90 p-8 shadow-[0_24px_80px_rgba(3,7,18,0.65)] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
          <Image
            src="/images/logo-header-white.png"
            alt={maintenance.siteName}
            width={168}
            height={28}
            priority
            className="h-7 w-auto object-contain"
          />
          <span className="rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 font-mono-gis text-[10px] font-medium uppercase tracking-wider text-amber-200">
            Maintenance
          </span>
        </div>

        <h1 className="mt-6 text-2xl font-normal tracking-[-0.02em] text-white">
          Scheduled Maintenance
        </h1>

        <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p className="leading-relaxed">{maintenance.message}</p>
        </div>

        <p className="mt-5 text-xs leading-relaxed text-white/65">
          Public browsing and subscriber map services are temporarily paused while system maintenance is underway.
        </p>

        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-white/60">
          <span>Administrators retain access via the admin portal.</span>
          <Link href="/login" className="font-semibold text-[#93c5fd] hover:text-white">
            Admin Sign In →
          </Link>
        </div>
      </div>
    </main>
  );
}
