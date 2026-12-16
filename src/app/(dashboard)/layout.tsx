import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth";
import { getUserSubscriptionAccess } from "@/services/subscription";
import { enforceMaintenanceGate } from "@/lib/maintenance";
import { UserShell } from "@/components/layout/UserShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await enforceMaintenanceGate();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const access = await getUserSubscriptionAccess(user.id);

  return (
    <UserShell
      user={{ fullName: user.fullName, email: user.email, roleCode: user.roleCode }}
      hasAccess={access.hasAccess}
    >
      {children}
    </UserShell>
  );
}
