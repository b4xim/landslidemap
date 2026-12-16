import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireAdmin } from "@/services/auth";
import { deleteMapVersion, unpublishDistrictMap } from "@/services/kml-pipeline";
import { readPrivateFile } from "@/services/storage";
import { getClientIp } from "@/lib/rate-limit";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ versionId: string }> }
) {
  try {
    await requireAdmin();
    const { versionId } = await context.params;

    const version = await prisma.mapVersion.findUnique({
      where: { id: versionId },
      include: { kmlFile: true },
    });

    if (!version) {
      return NextResponse.json({ error: "Map version not found" }, { status: 404 });
    }

    const buffer = await readPrivateFile(version.kmlFile.storageKey);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.google-earth.kml+xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="${version.kmlFile.originalFilename.replace(/[^a-zA-Z0-9._-]/g, "_")}"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ versionId: string }> }
) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const admin = await requireAdmin();
    const { versionId } = await context.params;

    const version = await prisma.mapVersion.findUnique({
      where: { id: versionId },
      include: { dataset: true },
    });
    if (!version) {
      return NextResponse.json({ error: "Map version not found" }, { status: 404 });
    }

    await unpublishDistrictMap({
      districtId: version.dataset.districtId,
      actorId: admin.id,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ unpublished: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ versionId: string }> }
) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const admin = await requireAdmin();
    const { versionId } = await context.params;

    await deleteMapVersion({
      versionId,
      actorId: admin.id,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
