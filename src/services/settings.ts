import { prisma } from "@/lib/prisma";

export async function getSystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "singleton" },
  });

  if (settings) return settings;

  return prisma.systemSettings.create({
    data: {
      id: "singleton",
    },
  });
}

export async function isMaintenanceModeEnabled(): Promise<{
  enabled: boolean;
  message: string;
  siteName: string;
}> {
  try {
    const settings = await getSystemSettings();
    return {
      enabled: settings.maintenanceMode,
      message: settings.maintenanceMessage,
      siteName: settings.siteName,
    };
  } catch {
    return {
      enabled: false,
      message: "Landslide Map is currently undergoing scheduled maintenance.",
      siteName: "Landslide Map",
    };
  }
}
