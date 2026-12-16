import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/http";
import { readPrivateFile } from "@/services/storage";
import { getSystemSettings } from "@/services/settings";
import { DistrictAccessError, resolveAuthorizedDistrictVersion } from "@/services/district-access";
import {
  extractLegendItems,
  getOrBuildDistrictTileEntry,
  shouldUseTiledRendering,
} from "@/services/vector-tiles";
import type { GeoJsonFeatureCollection } from "@/services/kml-processor";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const previewVersionId = req.nextUrl.searchParams.get("previewVersionId");

    const { district, version } = await resolveAuthorizedDistrictVersion(slug, previewVersionId);
    const geojsonFile = version.geojsonFile!;

    const [classifications, settings] = await Promise.all([
      prisma.hazardClassification.findMany({ orderBy: { sortOrder: "asc" } }),
      getSystemSettings(),
    ]);

    const useTiled = shouldUseTiledRendering(slug, Number(geojsonFile.sizeBytes));

    let geojson: GeoJsonFeatureCollection;
    let legendItems;

    if (useTiled) {
      // Build/warm server-side vector tile & point-in-polygon cache without transferring 20MB+ to browser
      const entry = await getOrBuildDistrictTileEntry({
        versionId: version.id,
        storageKey: geojsonFile.storageKey,
        classifications,
        hazardAttributeKey: settings.hazardAttributeKey,
      });
      legendItems = entry.legendItems;
      geojson = { type: "FeatureCollection", features: [] };
    } else {
      const geojsonBuffer = await readPrivateFile(geojsonFile.storageKey);
      geojson = JSON.parse(geojsonBuffer.toString("utf-8")) as GeoJsonFeatureCollection;
      legendItems = extractLegendItems(geojson, classifications);
    }

    return NextResponse.json({
      renderMode: useTiled ? "tiled" : "geojson",
      legendItems,
      district: {
        id: district.id,
        name: district.name,
        slug: district.slug,
        code: district.code,
        centerLat: district.centerLat,
        centerLng: district.centerLng,
        defaultZoom: district.defaultZoom,
      },
      metadata: {
        datasetTitle: version.dataset.title,
        sourceAttribution: version.dataset.sourceAttribution ?? version.sourceInfo,
        versionId: version.id,
        versionNumber: version.versionNumber,
        status: version.status,
        publicationDate: version.publicationDate,
        publishedAt: version.publishedAt,
        featureCount: version.featureCount,
        bbox:
          version.bboxMinLng !== null &&
          version.bboxMinLat !== null &&
          version.bboxMaxLng !== null &&
          version.bboxMaxLat !== null
            ? [version.bboxMinLng, version.bboxMinLat, version.bboxMaxLng, version.bboxMaxLat]
            : null,
      },
      styling: {
        hazardAttributeKey: settings.hazardAttributeKey,
        classifications,
      },
      geojson,
    });
  } catch (err) {
    if (err instanceof DistrictAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return handleApiError(err);
  }
}
