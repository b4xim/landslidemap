import { XMLParser } from "fast-xml-parser";

export type Position = [number, number];
export type LinearRing = Position[];

export interface GeoJsonFeature {
  type: "Feature";
  id?: string;
  geometry:
    | { type: "Point"; coordinates: Position }
    | { type: "LineString"; coordinates: Position[] }
    | { type: "Polygon"; coordinates: LinearRing[] }
    | { type: "MultiPolygon"; coordinates: LinearRing[][] };
  properties: Record<string, string | number | boolean | null>;
}

export interface GeoJsonFeatureCollection {
  type: "FeatureCollection";
  features: GeoJsonFeature[];
}

export interface KmlConversionReport {
  valid: boolean;
  featureCount: number;
  polygonCount: number;
  multiPolygonCount: number;
  pointCount: number;
  lineCount: number;
  skippedCount: number;
  simplified: boolean;
  bbox: [number, number, number, number] | null; // [minLng, minLat, maxLng, maxLat]
  attributeKeys: string[];
  distinctValues: Record<string, string[]>;
  warnings: string[];
}

export interface KmlConversionResult {
  geojson: GeoJsonFeatureCollection;
  report: KmlConversionReport;
}

export interface KmlConversionOptions {
  coordDecimals?: number;
  simplifyToleranceDegrees?: number;
  skipSimplification?: boolean;
}

export interface KmlStyleInfo {
  id: string;
  fillColor: string;
  fillOpacity: number;
  strokeColor: string;
  strokeWeight: number;
}

const MAX_VERTEX_THRESHOLD_FOR_SIMPLIFY = 500000;
const SIMPLIFY_TOLERANCE_DEGREES = 0.00004; // ~4.4m precision

/**
 * Converts KML color (aabbggrr) to CSS #rrggbb and alpha (0..1).
 */
function parseKmlColor(kmlColor: unknown): { hex: string; opacity: number } | null {
  if (typeof kmlColor !== "string" && typeof kmlColor !== "number") return null;
  const clean = String(kmlColor).trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{8}$/.test(clean)) return null;
  const aa = parseInt(clean.slice(0, 2), 16);
  const bb = clean.slice(2, 4);
  const gg = clean.slice(4, 6);
  const rr = clean.slice(6, 8);
  return {
    hex: `#${rr}${gg}${bb}`.toLowerCase(),
    opacity: Number((aa / 255).toFixed(2)),
  };
}

function collectKmlStyles(root: Record<string, unknown>): Map<string, KmlStyleInfo> {
  const styles = new Map<string, KmlStyleInfo>();
  const styleMaps = new Map<string, string>();

  function visit(node: Record<string, unknown>) {
    for (const s of asArray(node.Style as Record<string, unknown> | Record<string, unknown>[])) {
      const id = s?.["@_id"] ? String(s["@_id"]).trim() : "";
      if (!id) continue;
      const poly = s.PolyStyle as Record<string, unknown> | undefined;
      const line = s.LineStyle as Record<string, unknown> | undefined;
      const polyParsed = parseKmlColor(poly?.color);
      const lineParsed = parseKmlColor(line?.color);
      const outlineVal = poly?.outline !== undefined ? String(poly.outline).trim() : "1";
      const hasOutline = outlineVal !== "0" && outlineVal.toLowerCase() !== "false";

      styles.set(id, {
        id,
        fillColor: polyParsed?.hex ?? "#64748b",
        fillOpacity: polyParsed?.opacity ?? 0.45,
        strokeColor: lineParsed?.hex ?? polyParsed?.hex ?? "#334155",
        strokeWeight: hasOutline ? Number(line?.width) || 1 : 0,
      });
    }

    for (const sm of asArray(node.StyleMap as Record<string, unknown> | Record<string, unknown>[])) {
      const id = sm?.["@_id"] ? String(sm["@_id"]).trim() : "";
      if (!id) continue;
      for (const pair of asArray(sm.Pair as Record<string, unknown> | Record<string, unknown>[])) {
        if (String(pair?.key || "").trim() === "normal" && pair?.styleUrl) {
          styleMaps.set(id, String(pair.styleUrl).trim().replace(/^#/, ""));
        }
      }
    }

    for (const doc of asArray(node.Document as Record<string, unknown> | Record<string, unknown>[])) {
      visit(doc);
    }
    for (const folder of asArray(node.Folder as Record<string, unknown> | Record<string, unknown>[])) {
      visit(folder);
    }
  }

  visit(root);

  for (const [mapId, targetId] of styleMaps.entries()) {
    const resolved = styles.get(targetId);
    if (resolved) {
      styles.set(mapId, { ...resolved, id: mapId });
    }
  }

  return styles;
}

/**
 * Rejects XML DTD / ENTITY declarations to protect against XXE and Billion Laughs attacks.
 */
export function assertSafeXmlContent(xml: string) {
  if (!xml || xml.trim().length === 0) {
    throw new Error("KML file is empty");
  }
  const head = xml.slice(0, 8192).toUpperCase();
  if (head.includes("<!DOCTYPE") || head.includes("<!ENTITY")) {
    throw new Error("Unsafe XML declaration detected (DOCTYPE/ENTITY not permitted)");
  }
  if (!xml.includes("<kml") && !xml.includes("<Placemark")) {
    throw new Error("File does not appear to contain valid KML elements");
  }
}

function asArray<T>(val: T | T[] | undefined | null): T[] {
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val : [val];
}

function parseCoordinatesString(raw: unknown): Position[] {
  if (typeof raw !== "string" && typeof raw !== "number") return [];
  const text = String(raw).trim();
  if (!text) return [];

  const tokens = text.split(/\s+/);
  const positions: Position[] = [];

  for (const token of tokens) {
    const parts = token.split(",");
    if (parts.length < 2) continue;
    const lng = Number(parts[0]);
    const lat = Number(parts[1]);
    if (
      !Number.isFinite(lng) ||
      !Number.isFinite(lat) ||
      lng < -180 ||
      lng > 180 ||
      lat < -90 ||
      lat > 90
    ) {
      throw new Error(`Invalid coordinate out of WGS84 range: "${token}"`);
    }
    positions.push([Number(lng.toFixed(6)), Number(lat.toFixed(6))]);
  }

  return positions;
}

function closeRing(ring: Position[]): Position[] {
  if (ring.length < 3) return ring;
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    return [...ring, [first[0], first[1]]];
  }
  return ring;
}

function perpendicularDistance(pt: Position, lineStart: Position, lineEnd: Position): number {
  const dx = lineEnd[0] - lineStart[0];
  const dy = lineEnd[1] - lineStart[1];
  if (dx === 0 && dy === 0) {
    return Math.hypot(pt[0] - lineStart[0], pt[1] - lineStart[1]);
  }
  const num = Math.abs(dy * pt[0] - dx * pt[1] + lineEnd[0] * lineStart[1] - lineEnd[1] * lineStart[0]);
  const den = Math.hypot(dx, dy);
  return num / den;
}

function douglasPeucker(points: Position[], tolerance: number): Position[] {
  if (points.length <= 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, points.length - 1]];

  while (stack.length > 0) {
    const [first, last] = stack.pop()!;
    let maxDist = 0;
    let index = 0;
    for (let i = first + 1; i < last; i++) {
      const d = perpendicularDistance(points[i], points[first], points[last]);
      if (d > maxDist) {
        index = i;
        maxDist = d;
      }
    }
    if (maxDist > tolerance && index > first && index < last) {
      keep[index] = 1;
      if (index - first > 1) stack.push([first, index]);
      if (last - index > 1) stack.push([index, last]);
    }
  }

  const result: Position[] = [];
  for (let i = 0; i < points.length; i++) {
    if (keep[i]) result.push(points[i]);
  }
  return result;
}

function roundPosition(pos: Position, factor: number): Position {
  return [Math.round(pos[0] * factor) / factor, Math.round(pos[1] * factor) / factor];
}

function simplifyRing(ring: Position[], tolerance: number): Position[] {
  if (ring.length <= 8) return ring;
  const simplified = douglasPeucker(ring, tolerance);
  const closed = closeRing(simplified);
  return closed.length >= 4 ? closed : ring;
}

function extractPolygonRings(polygonNode: Record<string, unknown>): LinearRing[] {
  const rings: LinearRing[] = [];

  const outerBoundary = polygonNode.outerBoundaryIs as Record<string, unknown> | undefined;
  const outerRingNode = outerBoundary?.LinearRing as Record<string, unknown> | undefined;
  const outerCoords = closeRing(parseCoordinatesString(outerRingNode?.coordinates));
  if (outerCoords.length < 4) {
    throw new Error("Polygon outerBoundaryIs must contain at least 4 coordinates");
  }
  rings.push(outerCoords);

  const innerBoundaries = asArray(polygonNode.innerBoundaryIs as Record<string, unknown> | Record<string, unknown>[]);
  for (const inner of innerBoundaries) {
    const innerRingNode = inner?.LinearRing as Record<string, unknown> | undefined;
    const innerCoords = closeRing(parseCoordinatesString(innerRingNode?.coordinates));
    if (innerCoords.length >= 4) {
      rings.push(innerCoords);
    }
  }

  return rings;
}

function extractProperties(
  placemark: Record<string, unknown>,
  folderPath: string[],
  stylesMap: Map<string, KmlStyleInfo>
): Record<string, string | number | boolean | null> {
  const props: Record<string, string | number | boolean | null> = {};

  if (placemark.name !== undefined && placemark.name !== null) {
    props.name = String(placemark.name).trim();
  }
  if (placemark.description !== undefined && placemark.description !== null) {
    props.description = String(placemark.description).trim();
  }
  if (placemark.styleUrl !== undefined && placemark.styleUrl !== null) {
    const styleUrl = String(placemark.styleUrl).trim();
    props.styleUrl = styleUrl;
    const styleId = styleUrl.replace(/^#/, "");
    const style = stylesMap.get(styleId);
    if (style) {
      props._kml_fill_color = style.fillColor;
      props._kml_fill_opacity = style.fillOpacity;
      props._kml_stroke_color = style.strokeColor;
      props._kml_stroke_weight = style.strokeWeight;
    }
  }
  if (folderPath.length > 0) {
    props.kml_folder = folderPath.join(" / ");
  }

  const ext = placemark.ExtendedData as Record<string, unknown> | undefined;
  if (ext) {
    for (const dataNode of asArray(ext.Data as Record<string, unknown> | Record<string, unknown>[])) {
      const key = String(dataNode?.["@_name"] || "").trim();
      const val = dataNode?.value;
      if (key && val !== undefined && val !== null) {
        props[key] = typeof val === "object" ? JSON.stringify(val) : String(val).trim();
      }
    }
    for (const schemaData of asArray(ext.SchemaData as Record<string, unknown> | Record<string, unknown>[])) {
      for (const simple of asArray(schemaData?.SimpleData as Record<string, unknown> | Record<string, unknown>[])) {
        const key = String(simple?.["@_name"] || "").trim();
        const val = simple?.["#text"];
        if (key && val !== undefined && val !== null) {
          props[key] = String(val).trim();
        }
      }
    }
  }

  return props;
}

export function convertKmlToGeoJson(
  kmlText: string,
  options?: KmlConversionOptions
): KmlConversionResult {
  assertSafeXmlContent(kmlText);

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    processEntities: false,
    trimValues: true,
    parseTagValue: false,
  });

  const parsed = parser.parse(kmlText) as Record<string, unknown>;
  const kmlRoot = (parsed.kml as Record<string, unknown> | undefined) ?? parsed;
  const stylesMap = collectKmlStyles(kmlRoot);

  const features: GeoJsonFeature[] = [];
  const warnings: string[] = [];
  let skippedCount = 0;
  let polygonCount = 0;
  let multiPolygonCount = 0;
  let pointCount = 0;
  let lineCount = 0;

  function processPlacemark(pm: Record<string, unknown>, folderPath: string[]) {
    const props = extractProperties(pm, folderPath, stylesMap);
    const idAttr = pm["@_id"] ? String(pm["@_id"]) : undefined;

    try {
      if (pm.Polygon) {
        const polygons = asArray(pm.Polygon as Record<string, unknown> | Record<string, unknown>[]);
        if (polygons.length === 1) {
          const rings = extractPolygonRings(polygons[0]);
          features.push({
            type: "Feature",
            id: idAttr,
            geometry: { type: "Polygon", coordinates: rings },
            properties: props,
          });
          polygonCount++;
        } else {
          const multiCoords = polygons.map(extractPolygonRings);
          features.push({
            type: "Feature",
            id: idAttr,
            geometry: { type: "MultiPolygon", coordinates: multiCoords },
            properties: props,
          });
          multiPolygonCount++;
        }
        return;
      }

      if (pm.MultiGeometry) {
        const mg = pm.MultiGeometry as Record<string, unknown>;
        const mgPolygons = asArray(mg.Polygon as Record<string, unknown> | Record<string, unknown>[]);
        if (mgPolygons.length > 0) {
          const multiCoords = mgPolygons.map(extractPolygonRings);
          features.push({
            type: "Feature",
            id: idAttr,
            geometry: { type: "MultiPolygon", coordinates: multiCoords },
            properties: props,
          });
          multiPolygonCount++;
          return;
        }
        const mgPoints = asArray(mg.Point as Record<string, unknown> | Record<string, unknown>[]);
        for (const pt of mgPoints) {
          const coords = parseCoordinatesString(pt.coordinates);
          if (coords[0]) {
            features.push({
              type: "Feature",
              id: idAttr,
              geometry: { type: "Point", coordinates: coords[0] },
              properties: props,
            });
            pointCount++;
          }
        }
        if (mgPolygons.length === 0 && mgPoints.length === 0) {
          skippedCount++;
          warnings.push(`Skipped unsupported MultiGeometry in placemark "${props.name || idAttr || "unnamed"}"`);
        }
        return;
      }

      if (pm.Point) {
        const pt = pm.Point as Record<string, unknown>;
        const coords = parseCoordinatesString(pt.coordinates);
        if (coords[0]) {
          features.push({
            type: "Feature",
            id: idAttr,
            geometry: { type: "Point", coordinates: coords[0] },
            properties: props,
          });
          pointCount++;
          return;
        }
      }

      if (pm.LineString) {
        const ls = pm.LineString as Record<string, unknown>;
        const coords = parseCoordinatesString(ls.coordinates);
        if (coords.length >= 2) {
          features.push({
            type: "Feature",
            id: idAttr,
            geometry: { type: "LineString", coordinates: coords },
            properties: props,
          });
          lineCount++;
          return;
        }
      }

      skippedCount++;
      warnings.push(`Placemark "${props.name || idAttr || "unnamed"}" had no supported geometry.`);
    } catch (err) {
      skippedCount++;
      warnings.push(
        `Placemark "${props.name || idAttr || "unnamed"}" error: ${
          err instanceof Error ? err.message : "Invalid geometry"
        }`
      );
    }
  }

  function walkContainer(node: Record<string, unknown>, folderPath: string[]) {
    for (const pm of asArray(node.Placemark as Record<string, unknown> | Record<string, unknown>[])) {
      processPlacemark(pm, folderPath);
    }
    for (const doc of asArray(node.Document as Record<string, unknown> | Record<string, unknown>[])) {
      const nextPath = doc.name ? [...folderPath, String(doc.name)] : folderPath;
      walkContainer(doc, nextPath);
    }
    for (const folder of asArray(node.Folder as Record<string, unknown> | Record<string, unknown>[])) {
      const nextPath = folder.name ? [...folderPath, String(folder.name)] : folderPath;
      walkContainer(folder, nextPath);
    }
  }

  walkContainer(kmlRoot, []);

  if (features.length === 0) {
    throw new Error("No valid geographic features could be extracted from the KML file");
  }

  // Count total vertices to decide if gentle simplification should be applied
  let totalVertices = 0;
  for (const f of features) {
    if (f.geometry.type === "Polygon") {
      for (const r of f.geometry.coordinates) totalVertices += r.length;
    } else if (f.geometry.type === "MultiPolygon") {
      for (const p of f.geometry.coordinates) {
        for (const r of p) totalVertices += r.length;
      }
    }
  }

  const tolerance = options?.simplifyToleranceDegrees ?? SIMPLIFY_TOLERANCE_DEGREES;
  let simplified = false;
  if (!options?.skipSimplification && totalVertices > MAX_VERTEX_THRESHOLD_FOR_SIMPLIFY) {
    simplified = true;
    for (const f of features) {
      if (f.geometry.type === "Polygon") {
        f.geometry.coordinates = f.geometry.coordinates.map((ring) =>
          simplifyRing(ring, tolerance)
        );
      } else if (f.geometry.type === "MultiPolygon") {
        f.geometry.coordinates = f.geometry.coordinates.map((poly) =>
          poly.map((ring) => simplifyRing(ring, tolerance))
        );
      }
    }
    warnings.push(
      `Applied geometry simplification (${totalVertices.toLocaleString()} vertices exceeded threshold; tolerance ${tolerance}°) to optimize browser rendering.`
    );
  }

  if (typeof options?.coordDecimals === "number" && options.coordDecimals >= 0) {
    const factor = Math.pow(10, Math.min(8, Math.floor(options.coordDecimals)));
    for (const f of features) {
      if (f.geometry.type === "Point") {
        f.geometry.coordinates = roundPosition(f.geometry.coordinates, factor);
      } else if (f.geometry.type === "LineString") {
        f.geometry.coordinates = f.geometry.coordinates.map((p) => roundPosition(p, factor));
      } else if (f.geometry.type === "Polygon") {
        f.geometry.coordinates = f.geometry.coordinates.map((r) =>
          closeRing(r.map((p) => roundPosition(p, factor)))
        );
      } else if (f.geometry.type === "MultiPolygon") {
        f.geometry.coordinates = f.geometry.coordinates.map((poly) =>
          poly.map((r) => closeRing(r.map((p) => roundPosition(p, factor))))
        );
      }
    }
    warnings.push(
      `Rounded output coordinates to ${Math.min(8, Math.floor(options.coordDecimals))} decimal places to reduce payload size.`
    );
  }

  // Compute bounding box & attribute summaries
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  const attributeSet = new Set<string>();
  const distinctMap = new Map<string, Set<string>>();

  function trackCoord(pos: Position) {
    if (pos[0] < minLng) minLng = pos[0];
    if (pos[0] > maxLng) maxLng = pos[0];
    if (pos[1] < minLat) minLat = pos[1];
    if (pos[1] > maxLat) maxLat = pos[1];
  }

  for (const f of features) {
    if (f.geometry.type === "Point") {
      trackCoord(f.geometry.coordinates);
    } else if (f.geometry.type === "LineString") {
      f.geometry.coordinates.forEach(trackCoord);
    } else if (f.geometry.type === "Polygon") {
      f.geometry.coordinates.forEach((r) => r.forEach(trackCoord));
    } else if (f.geometry.type === "MultiPolygon") {
      f.geometry.coordinates.forEach((p) => p.forEach((r) => r.forEach(trackCoord)));
    }

    for (const [k, v] of Object.entries(f.properties)) {
      if (k.startsWith("_kml_")) continue;
      attributeSet.add(k);
      if (v !== null && v !== undefined && k !== "description") {
        let set = distinctMap.get(k);
        if (!set) {
          set = new Set<string>();
          distinctMap.set(k, set);
        }
        if (set.size < 40) {
          set.add(String(v));
        }
      }
    }
  }

  const bbox: [number, number, number, number] | null =
    Number.isFinite(minLng) && Number.isFinite(minLat)
      ? [minLng, minLat, maxLng, maxLat]
      : null;

  const distinctValues: Record<string, string[]> = {};
  for (const [k, set] of distinctMap.entries()) {
    distinctValues[k] = Array.from(set);
  }

  return {
    geojson: {
      type: "FeatureCollection",
      features,
    },
    report: {
      valid: true,
      featureCount: features.length,
      polygonCount,
      multiPolygonCount,
      pointCount,
      lineCount,
      skippedCount,
      simplified,
      bbox,
      attributeKeys: Array.from(attributeSet),
      distinctValues,
      warnings,
    },
  };
}
