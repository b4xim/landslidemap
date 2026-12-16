import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { systemSettingsSchema } from "@/lib/validation";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireAdmin } from "@/services/auth";
import { getSystemSettings } from "@/services/settings";
import { logAuditEvent } from "@/services/audit";
import { getClientIp } from "@/lib/rate-limit";

const delegatedAdminSettingsSchema = z.object({
  siteName: z.string().trim().min(2).max(120),
  supportEmail: z.string().trim().email(),
  siteDescription: z.string().trim().min(10).max(500),
  registrationEnabled: z.boolean(),
  maintenanceMode: z.boolean(),
  maintenanceMessage: z.string().trim().min(5).max(500),
});

export async function GET() {
  try {
    const admin = await requireAdmin();
    const isSuperAdmin = admin.roleCode === "SUPER_ADMIN";
    const settings = await getSystemSettings();

    if (!isSuperAdmin) {
      return NextResponse.json({
        roleCode: admin.roleCode,
        settings: {
          siteName: settings.siteName,
          supportEmail: settings.supportEmail,
          siteDescription: settings.siteDescription,
          registrationEnabled: settings.registrationEnabled,
          maintenanceMode: settings.maintenanceMode,
          maintenanceMessage: settings.maintenanceMessage,
        },
        integrations: null,
      });
    }

    const env = getEnv();
    const integrations = {
      razorpayConfigured: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_PLAN_ID),
      razorpayWebhookConfigured: Boolean(env.RAZORPAY_WEBHOOK_SECRET),
      razorpayMode: env.RAZORPAY_MODE,
      googleOAuthConfigured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      googleMapsConfigured: Boolean(env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY),
      storageProvider: env.STORAGE_PROVIDER,
      localStorageRoot: env.LOCAL_STORAGE_ROOT,
      kmlImportDirectory: env.KML_IMPORT_DIRECTORY,
      smtpConfigured: Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS),
      appUrl: env.APP_URL,
    };

    return NextResponse.json({ roleCode: admin.roleCode, settings, integrations });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const admin = await requireAdmin();
    const isSuperAdmin = admin.roleCode === "SUPER_ADMIN";
    const body = await req.json();
    const prev = await getSystemSettings();

    const updated = isSuperAdmin
      ? await (async () => {
          const parsed = systemSettingsSchema.parse(body);
          return prisma.systemSettings.update({
            where: { id: "singleton" },
            data: {
              ...parsed,
              logoUrl: parsed.logoUrl || null,
              supportPhone: parsed.supportPhone || null,
              supportDetails: parsed.supportDetails || null,
              updatedById: admin.id,
            },
          });
        })()
      : await (async () => {
          const parsed = delegatedAdminSettingsSchema.parse(body);
          return prisma.systemSettings.update({
            where: { id: "singleton" },
            data: {
              siteName: parsed.siteName,
              supportEmail: parsed.supportEmail,
              siteDescription: parsed.siteDescription,
              registrationEnabled: parsed.registrationEnabled,
              maintenanceMode: parsed.maintenanceMode,
              maintenanceMessage: parsed.maintenanceMessage,
              updatedById: admin.id,
            },
          });
        })();

    const ip = getClientIp(req.headers);

    if (prev.maintenanceMode !== updated.maintenanceMode) {
      await logAuditEvent({
        actorId: admin.id,
        action: updated.maintenanceMode ? "MAINTENANCE_MODE_ENABLED" : "MAINTENANCE_MODE_DISABLED",
        targetType: "SystemSettings",
        targetId: "singleton",
        metadata: { message: updated.maintenanceMessage },
        ipAddress: ip,
      });
    }

    await logAuditEvent({
      actorId: admin.id,
      action: "SYSTEM_SETTINGS_UPDATED",
      targetType: "SystemSettings",
      targetId: "singleton",
      metadata: {
        mapProvider: updated.mapProvider,
        registrationEnabled: updated.registrationEnabled,
        googleOAuthEnabled: updated.googleOAuthEnabled,
      },
      ipAddress: ip,
    });

    return NextResponse.json({ settings: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
