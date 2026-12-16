import React from "react";
import { redirect } from "next/navigation";
import { RoleName } from "@prisma/client";
import { getCurrentUser } from "@/services/auth";
import { AdminShell } from "@/components/layout/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin");
  }
  if (user.roleCode !== RoleName.ADMIN && user.roleCode !== RoleName.SUPER_ADMIN) {
    redirect("/map");
  }

  return (
    <AdminShell
      admin={{
        fullName: user.fullName,
        email: user.email,
        roleCode: user.roleCode,
      }}
    >
      {children}
    </AdminShell>
  );
}
