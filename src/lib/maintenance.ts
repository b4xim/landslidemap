import { redirect } from "next/navigation";
import { RoleName } from "@prisma/client";
import { getCurrentUser } from "@/services/auth";
import { isMaintenanceModeEnabled } from "@/services/settings";

/**
 * Enforces maintenance mode server-side on public and user pages.
 * Administrators retain full platform access while visitors/normal users are directed to /maintenance.
 */
export async function enforceMaintenanceGate() {
  const maintenance = await isMaintenanceModeEnabled();
  if (!maintenance.enabled) return;

  const user = await getCurrentUser();
  if (user && (user.roleCode === RoleName.ADMIN || user.roleCode === RoleName.SUPER_ADMIN)) {
    return;
  }

  redirect("/maintenance");
}
