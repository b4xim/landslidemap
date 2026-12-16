import { describe, expect, it } from "vitest";
import type * as GeoJSON from "geojson";
import {
  createVectorTileIndex,
  extractLegendItems,
  getStyledTileFeatures,
  inspectPointInEntry,
  shouldUseTiledRendering,
  type CachedDistrictTileEntry,
} from "@/services/vector-tiles";
import type { GeoJsonFeatureCollection } from "@/services/kml-processor";

describe("Vector Tiles & Server-Side Point Inspection", () => {
  const sampleGeoJson: GeoJsonFeatureCollection = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [77.0, 9.8],
              [77.2, 9.8],
              [77.2, 10.0],
              [77.0, 10.0],
              [77.0, 9.8],
            ],
            [
              [77.05, 9.85],
              [77.15, 9.85],
              [77.15, 9.95],
              [77.05, 9.95],
              [77.05, 9.85],
            ],
          ],
        },
        properties: {
          Susceptibi: "High",
          _kml_fill_color: "#dc3030",
          _kml_fill_opacity: 0.6,
          _kml_stroke_color: "#dc3030",
          _kml_stroke_weight: 0,
        },
      },
    ],
  };

  it("enables tiled mode for idukki and large datasets above threshold", () => {
    expect(shouldUseTiledRendering("idukki", 500_000)).toBe(true);
    expect(shouldUseTiledRendering("malappuram", 500_000)).toBe(false);
    expect(shouldUseTiledRendering("wayanad", 5 * 1024 * 1024)).toBe(true);
  });

  it("extracts KML legend items and slices styled vector tiles cleanly", () => {
    const legend = extractLegendItems(sampleGeoJson, []);
    expect(legend).toEqual([{ label: "High", color: "#dc3030", opacity: 0.6 }]);

    const tileIndex = createVectorTileIndex(sampleGeoJson as unknown as GeoJSON.GeoJSON, {
      maxZoom: 18,
      extent: 4096,
    });
    const entry: CachedDistrictTileEntry = {
      versionId: "v1",
      tileIndex,
      legendItems: legend,
      renderedTiles: new Map(),
      polygons: [
        {
          bbox: [77.0, 9.8, 77.2, 10.0],
          rings:
            sampleGeoJson.features[0].geometry.type === "Polygon"
              ? sampleGeoJson.features[0].geometry.coordinates
              : [],
          properties: sampleGeoJson.features[0].properties,
          classification: null,
        },
      ],
    };

    // Web Mercator tile containing (lng=77.1, lat=9.9) at zoom 10 -> x=731, y=483
    const n = 1 << 10;
    const tx = Math.floor(((77.1 + 180) / 360) * n);
    const latRad = (9.9 * Math.PI) / 180;
    const ty = Math.floor(
      ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
    );

    const tileFeatures = getStyledTileFeatures(entry, 10, tx, ty, [], "Susceptibi");
    expect(tileFeatures.length).toBeGreaterThan(0);
    expect(tileFeatures[0].fc).toBe("#dc3030");
    expect(tileFeatures[0].t).toBe(3);

    // Point inside outer ring & outside hole -> hit
    const insideHit = inspectPointInEntry(entry, 9.82, 77.02);
    expect(insideHit?.properties.Susceptibi).toBe("High");

    // Point inside polygon hole -> miss
    const holeMiss = inspectPointInEntry(entry, 9.9, 77.1);
    expect(holeMiss).toBeNull();

    // Point far outside bbox -> miss
    const outsideMiss = inspectPointInEntry(entry, 11.0, 76.0);
    expect(outsideMiss).toBeNull();
  });
});
