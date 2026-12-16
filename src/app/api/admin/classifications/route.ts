import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hazardClassificationSchema } from "@/lib/validation";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireSuperAdmin } from "@/services/auth";
import { logAuditEvent } from "@/services/audit";
import { getClientIp } from "@/lib/rate-limit";

export async function GET() {
  try {
    await requireSuperAdmin();
    const classifications = await prisma.hazardClassification.findMany({
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json({ classifications });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const admin = await requireSuperAdmin();
    const body = await req.json();
    const parsed = hazardClassificationSchema.parse(body);

    const created = await prisma.hazardClassification.upsert({
      where: { code: parsed.code },
      update: {
        label: parsed.label,
        description: parsed.description ?? null,
        matchValues: parsed.matchValues,
        fillColor: parsed.fillColor,
        strokeColor: parsed.strokeColor,
        fillOpacity: parsed.fillOpacity,
        strokeWidth: parsed.strokeWidth,
        sortOrder: parsed.sortOrder,
        isDefault: parsed.isDefault,
      },
      create: {
        code: parsed.code,
        label: parsed.label,
        description: parsed.description ?? null,
        matchValues: parsed.matchValues,
        fillColor: parsed.fillColor,
        strokeColor: parsed.strokeColor,
        fillOpacity: parsed.fillOpacity,
        strokeWidth: parsed.strokeWidth,
        sortOrder: parsed.sortOrder,
        isDefault: parsed.isDefault,
      },
    });

    await logAuditEvent({
      actorId: admin.id,
      action: "HAZARD_CLASSIFICATION_SAVED",
      targetType: "HazardClassification",
      targetId: created.id,
      metadata: { code: created.code, label: created.label },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ classification: created });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const admin = await requireSuperAdmin();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    await prisma.hazardClassification.delete({ where: { id } });
    await logAuditEvent({
      actorId: admin.id,
      action: "HAZARD_CLASSIFICATION_DELETED",
      targetType: "HazardClassification",
      targetId: id,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
