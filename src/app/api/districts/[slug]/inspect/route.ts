import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/http";
import { getSystemSettings } from "@/services/settings";
import { DistrictAccessError, resolveAuthorizedDistrictVersion } from "@/services/district-access";
import { getOrBuildDistrictTileEntry, inspectPointInEntry } from "@/services/vector-tiles";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const lat = Number(req.nextUrl.searchParams.get("lat"));
    const lng = Number(req.nextUrl.searchParams.get("lng"));

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return NextResponse.json({ error: "Valid lat and lng query parameters are required" }, { status: 400 });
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

    const hit = inspectPointInEntry(entry, lat, lng);
    if (!hit) {
      return NextResponse.json({ hit: false });
    }

    return NextResponse.json({
      hit: true,
      classification: hit.classification,
      properties: hit.properties,
    });
  } catch (err) {
    if (err instanceof DistrictAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return handleApiError(err);
  }
}
