import geojsonvt from "geojson-vt";
import sharp from "sharp";
import type * as GeoJSON from "geojson";
import type { GeoJsonFeatureCollection, LinearRing, Position } from "@/services/kml-processor";
import {
  remapHazardColor,
  resolveFeatureClassification,
  type HazardClassificationRule,
} from "@/services/hazard-style";
import { readPrivateFile } from "@/services/storage";

export interface LegendSummaryItem {
  label: string;
  color: string;
  opacity: number;
}

export interface CompactTileFeature {
  t: number; // 1 = Point, 2 = LineString, 3 = Polygon
  g: unknown;
  fc: string;
  fo: number;
  sc: string;
  sw: number;
}

interface IndexedPolygon {
  bbox: [number, number, number, number];
  rings: LinearRing[];
  properties: Record<string, unknown>;
  classification: HazardClassificationRule | null;
}

export interface VectorTileOptions {
  maxZoom?: number;
  tolerance?: number;
  extent?: number;
  buffer?: number;
  indexMaxZoom?: number;
  indexMaxPoints?: number;
}

export interface VectorTileRawFeature {
  geometry: unknown;
  type: number;
  tags?: Record<string, unknown>;
}

export interface VectorTileResult {
  features: VectorTileRawFeature[];
}

export interface VectorTileIndex {
  getTile(z: number | string, x: number | string, y: number | string): VectorTileResult | null;
}

export function createVectorTileIndex(
  data: GeoJSON.GeoJSON,
  options: VectorTileOptions
): VectorTileIndex {
  const Ctor = geojsonvt as unknown as new (
    d: GeoJSON.GeoJSON,
    o: VectorTileOptions
  ) => VectorTileIndex;
  return new Ctor(data, options);
}

export interface CachedDistrictTileEntry {
  versionId: string;
  tileIndex: VectorTileIndex;
  legendItems: LegendSummaryItem[];
  polygons: IndexedPolygon[];
  renderedTiles: Map<string, Buffer>;
}

const TILE_CACHE_LIMIT = 4;
const RENDERED_TILE_LRU_LIMIT = 350;
let transparentPixelWebpPromise: Promise<Buffer> | null = null;

export function getTransparentPixelWebp(): Promise<Buffer> {
  if (!transparentPixelWebpPromise) {
    transparentPixelWebpPromise = sharp({
      create: {
        width: 1,
        height: 1,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .webp({ lossless: true })
      .toBuffer();
  }
  return transparentPixelWebpPromise;
}

const globalTileStore = globalThis as unknown as {
  __landslideTileCache?: Map<string, Promise<CachedDistrictTileEntry>>;
};

function getCache(): Map<string, Promise<CachedDistrictTileEntry>> {
  if (!globalTileStore.__landslideTileCache) {
    globalTileStore.__landslideTileCache = new Map();
  }
  return globalTileStore.__landslideTileCache;
}

export function shouldUseTiledRendering(slug: string, geojsonByteLength: number): boolean {
  return slug === "idukki" || geojsonByteLength > 1 * 1024 * 1024;
}

function computeRingBbox(ring: Position[]): [number, number, number, number] {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const x = ring[i][0];
    const y = ring[i][1];
    if (x < minLng) minLng = x;
    if (x > maxLng) maxLng = x;
    if (y < minLat) minLat = y;
    if (y > maxLat) maxLat = y;
  }
  return [minLng, minLat, maxLng, maxLat];
}

function pointInRing(lng: number, lat: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 0.0) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function extractLegendItems(
  geojson: GeoJsonFeatureCollection,
  classifications: HazardClassificationRule[]
): LegendSummaryItem[] {
  const kmlLegendMap = new Map<string, LegendSummaryItem>();
  for (const f of geojson.features) {
    const rawColor =
      typeof f.properties._kml_fill_color === "string" ? f.properties._kml_fill_color : null;
    if (!rawColor) continue;
    const color = remapHazardColor(rawColor);
    const label = String(f.properties.Susceptibi || f.properties.name || "Zone");
    if (!kmlLegendMap.has(label)) {
      kmlLegendMap.set(label, {
        label,
        color,
        opacity:
          typeof f.properties._kml_fill_opacity === "number"
            ? f.properties._kml_fill_opacity
            : 0.6,
      });
    }
  }
  if (kmlLegendMap.size > 0) {
    return Array.from(kmlLegendMap.values());
  }

  return classifications.map((cls) => ({
    label: cls.label,
    color: cls.fillColor,
    opacity: cls.fillOpacity,
  }));
}

async function buildEntry(params: {
  versionId: string;
  storageKey: string;
  classifications: HazardClassificationRule[];
  hazardAttributeKey: string;
}): Promise<CachedDistrictTileEntry> {
  const buf = await readPrivateFile(params.storageKey);
  const geojson = JSON.parse(buf.toString("utf-8")) as GeoJsonFeatureCollection;

  const tileIndex = createVectorTileIndex(geojson as unknown as GeoJSON.GeoJSON, {
    maxZoom: 19,
    indexMaxZoom: 11,
    indexMaxPoints: 100000,
    tolerance: 1,
    extent: 4096,
    buffer: 64,
  });

  const legendItems = extractLegendItems(geojson, params.classifications);

  const polygons: IndexedPolygon[] = [];
  for (const f of geojson.features) {
    const props = f.properties as Record<string, unknown>;
    const classification = resolveFeatureClassification(
      props,
      params.classifications,
      params.hazardAttributeKey
    );

    if (f.geometry.type === "Polygon" && f.geometry.coordinates.length > 0) {
      polygons.push({
        bbox: computeRingBbox(f.geometry.coordinates[0]),
        rings: f.geometry.coordinates,
        properties: props,
        classification,
      });
    } else if (f.geometry.type === "MultiPolygon") {
      for (const poly of f.geometry.coordinates) {
        if (poly.length === 0) continue;
        polygons.push({
          bbox: computeRingBbox(poly[0]),
          rings: poly,
          properties: props,
          classification,
        });
      }
    }
  }

  return {
    versionId: params.versionId,
    tileIndex,
    legendItems,
    polygons,
    renderedTiles: new Map(),
  };
}

export async function getOrBuildDistrictTileEntry(params: {
  versionId: string;
  storageKey: string;
  classifications: HazardClassificationRule[];
  hazardAttributeKey: string;
}): Promise<CachedDistrictTileEntry> {
  const cache = getCache();
  const existing = cache.get(params.versionId);
  if (existing) {
    // Refresh LRU order
    cache.delete(params.versionId);
    cache.set(params.versionId, existing);
    return existing;
  }

  const promise = buildEntry(params).catch((err) => {
    cache.delete(params.versionId);
    throw err;
  });

  cache.set(params.versionId, promise);
  while (cache.size > TILE_CACHE_LIMIT) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
    else break;
  }

  return promise;
}

export function getStyledTileFeatures(
  entry: CachedDistrictTileEntry,
  z: number,
  x: number,
  y: number,
  classifications: HazardClassificationRule[],
  hazardAttributeKey: string
): CompactTileFeature[] {
  const tile = entry.tileIndex.getTile(z, x, y);
  if (!tile || !tile.features || tile.features.length === 0) {
    return [];
  }

  const result: CompactTileFeature[] = [];
  for (const f of tile.features) {
    const props = (f.tags ?? {}) as Record<string, unknown>;
    const kmlFill = typeof props._kml_fill_color === "string" ? props._kml_fill_color : null;
    const kmlOpacity =
      typeof props._kml_fill_opacity === "number" ? props._kml_fill_opacity : null;
    const kmlStroke =
      typeof props._kml_stroke_color === "string" ? props._kml_stroke_color : null;
    const kmlWeight = typeof props._kml_stroke_weight === "number" ? props._kml_stroke_weight : null;

    if (kmlFill) {
      const mappedFill = remapHazardColor(kmlFill);
      const mappedStroke = kmlStroke ? remapHazardColor(kmlStroke) : mappedFill;
      result.push({
        t: f.type,
        g: f.geometry,
        fc: mappedFill,
        fo: kmlOpacity ?? 0.55,
        sc: mappedStroke,
        sw: kmlWeight !== null ? kmlWeight : 0.75,
      });
    } else {
      const matched = resolveFeatureClassification(props, classifications, hazardAttributeKey);
      result.push({
        t: f.type,
        g: f.geometry,
        fc: matched?.fillColor ?? "#64748b",
        fo: matched?.fillOpacity ?? 0.4,
        sc: matched?.strokeColor ?? "#334155",
        sw: matched?.strokeWidth ?? 1.2,
      });
    }
  }

  return result;
}

export async function renderStyledTileWebp(
  entry: CachedDistrictTileEntry,
  z: number,
  x: number,
  y: number,
  classifications: HazardClassificationRule[],
  hazardAttributeKey: string
): Promise<Buffer> {
  const key = `${z}/${x}/${y}`;
  const cached = entry.renderedTiles.get(key);
  if (cached) {
    entry.renderedTiles.delete(key);
    entry.renderedTiles.set(key, cached);
    return cached;
  }

  const feats = getStyledTileFeatures(entry, z, x, y, classifications, hazardAttributeKey);
  if (feats.length === 0) {
    return getTransparentPixelWebp();
  }

  let paths = "";
  let groupOpacity = 0.6;
  let maxOpacity = 0;
  for (let i = 0; i < feats.length; i++) {
    const f = feats[i];
    if (f.t !== 3) continue;
    const rings = f.g as number[][][];
    if (!rings || rings.length === 0) continue;

    let d = "";
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      if (ring.length < 3) continue;
      d += `M${ring[0][0]},${ring[0][1]}`;
      for (let p = 1; p < ring.length; p++) {
        d += `L${ring[p][0]},${ring[p][1]}`;
      }
      d += "Z";
    }
    if (!d) continue;

    if (f.fo > maxOpacity) {
      maxOpacity = f.fo;
    }
    const strokeAttrs =
      f.sw > 0
        ? ` stroke="${f.sc}" stroke-width="${Math.max(4, f.sw * 8)}"`
        : ` shape-rendering="crispEdges"`;
    // Draw opaque inside a single <g opacity="..."> so adjacent/overlapping polygons
    // never alpha-blend into muddy seams.
    paths += `<path d="${d}" fill="${f.fc}" fill-rule="evenodd"${strokeAttrs}/>`;
  }

  if (!paths) {
    return getTransparentPixelWebp();
  }

  if (maxOpacity > 0 && maxOpacity <= 1) {
    groupOpacity = maxOpacity;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 4096 4096"><g opacity="${groupOpacity}">${paths}</g></svg>`;
  const webpBuf = await sharp(Buffer.from(svg), { limitInputPixels: false })
    .webp({ quality: 82 })
    .toBuffer();

  entry.renderedTiles.set(key, webpBuf);
  while (entry.renderedTiles.size > RENDERED_TILE_LRU_LIMIT) {
    const oldest = entry.renderedTiles.keys().next().value;
    if (oldest) entry.renderedTiles.delete(oldest);
    else break;
  }

  return webpBuf;
}

export function inspectPointInEntry(
  entry: CachedDistrictTileEntry,
  lat: number,
  lng: number
): { classification: HazardClassificationRule | null; properties: Record<string, unknown> } | null {
  for (let i = 0; i < entry.polygons.length; i++) {
    const poly = entry.polygons[i];
    const [minLng, minLat, maxLng, maxLat] = poly.bbox;
    if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) {
      continue;
    }
    if (!pointInRing(lng, lat, poly.rings[0])) {
      continue;
    }
    let inHole = false;
    for (let h = 1; h < poly.rings.length; h++) {
      if (pointInRing(lng, lat, poly.rings[h])) {
        inHole = true;
        break;
      }
    }
    if (!inHole) {
      return {
        classification: poly.classification,
        properties: poly.properties,
      };
    }
  }
  return null;
}
