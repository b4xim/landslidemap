import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/http";
import { getSystemSettings } from "@/services/settings";
import { DistrictAccessError, resolveAuthorizedDistrictVersion } from "@/services/district-access";
import { getOrBuildDistrictTileEntry, renderStyledTileWebp } from "@/services/vector-tiles";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string; z: string; x: string; y: string }> }
) {
  try {
    const { slug, z: zStr, x: xStr, y: yStr } = await context.params;
    const z = Number.parseInt(zStr, 10);
    const x = Number.parseInt(xStr, 10);
    const y = Number.parseInt(yStr, 10);

    if (
      !Number.isInteger(z) ||
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      z < 0 ||
      z > 20 ||
      x < 0 ||
      y < 0
    ) {
      return NextResponse.json({ error: "Invalid tile coordinates" }, { status: 400 });
    }

    const previewVersionId = req.nextUrl.searchParams.get("previewVersionId");
    const { version } = await resolveAuthorizedDistrictVersion(slug, previewVersionId);
    const geojsonFile = version.geojsonFile!;

    const [classifications, settings] = await Promise.all([
      prisma.hazardClassification.findMany({ orderBy: { sortOrder: "asc" } }),
      getSystemSettings(),
    ]);

    const entry = await getOrBuildDistrictTileEntry({
      versionId: version.id,
      storageKey: geojsonFile.storageKey,
      classifications,
      hazardAttributeKey: settings.hazardAttributeKey,
    });

    const webpBuffer = await renderStyledTileWebp(
      entry,
      z,
      x,
      y,
      classifications,
      settings.hazardAttributeKey
    );

    return new NextResponse(new Uint8Array(webpBuffer), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": previewVersionId
          ? "private, no-store"
          : "private, max-age=86400",
      },
    });
  } catch (err) {
    if (err instanceof DistrictAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return handleApiError(err);
  }
}
