import React from "react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { enforceMaintenanceGate } from "@/lib/maintenance";
import { getSystemSettings } from "@/services/settings";

export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  await enforceMaintenanceGate();

  let siteName = "Landslide Map";
  let supportEmail = "landslidemap@gmail.com";

  try {
    const settings = await getSystemSettings();
    siteName = settings.siteName;
    supportEmail = settings.supportEmail;
  } catch {
    // Allow build or unseeded startup gracefully
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#090d1a]">
      <PublicHeader siteName={siteName} />
      <main className="flex-1">{children}</main>
      <PublicFooter siteName={siteName} supportEmail={supportEmail} />
    </div>
  );
}
