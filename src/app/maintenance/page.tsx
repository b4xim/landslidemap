import Link from "next/link";
import { Compass, ShieldAlert } from "lucide-react";
import { isMaintenanceModeEnabled } from "@/services/settings";

export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const maintenance = await isMaintenanceModeEnabled();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f7f6f2] px-4">
      <div className="w-full max-w-lg rounded-[4px] border border-[#dad8d0] bg-white p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-[4px] bg-[#143628] text-white">
            <Compass className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#66737e]">
              {maintenance.siteName}
            </p>
            <h1 className="text-xl font-semibold text-[#141c24]">Scheduled Maintenance</h1>
          </div>
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-[4px] border border-[#fde68a] bg-[#fffbeb] p-4 text-sm text-[#92400e]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">{maintenance.message}</p>
        </div>

        <p className="mt-5 text-xs leading-relaxed text-[#66737e]">
          Public browsing and subscriber map services are temporarily paused while system maintenance is underway.
        </p>

        <div className="mt-6 flex items-center justify-between border-t border-[#efede7] pt-4 text-xs text-[#66737e]">
          <span>Administrators can sign in to manage the platform.</span>
          <Link href="/login" className="font-medium text-[#143628] underline">
            Admin Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
