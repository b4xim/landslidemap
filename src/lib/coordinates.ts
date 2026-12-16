export interface ParsedCoordinates {
  lat: number;
  lng: number;
  raw: string;
}

export type CoordinateParseOutcome =
  | { kind: "not_coordinates" }
  | { kind: "valid"; coords: ParsedCoordinates }
  | { kind: "invalid"; error: string };

/**
 * Parses direct coordinate inputs in the unified search field:
 * - Decimal pairs: "10.8505, 76.2711", "10.8505 76.2711", "(10.8505, 76.2711)", "@10.8505,76.2711"
 * - Decimal with degree/hemisphere: "10.8505° N, 76.2711° E", "10.8505 N 76.2711 E"
 * - DMS / DDM: "10°51'01.8\"N 76°16'16.0\"E", "10° 51.03' N, 76° 16.26' E"
 * - Explicit labels: "lat: 10.8505, lng: 76.2711", "latitude 10.8505 longitude 76.2711"
 * - Google Maps URLs containing @lat,lng or ?q=lat,lng
 */
export function parseCoordinateInput(input: string): CoordinateParseOutcome {
  const rawTrimmed = input.trim();
  if (!rawTrimmed) return { kind: "not_coordinates" };

  // Extract coordinates from Google Maps URLs if pasted directly
  const urlMatch =
    rawTrimmed.match(/^https?:\/\/[^\s]*?(?:@|[?&](?:q|ll)=)([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)/i);
  if (urlMatch) {
    return validateLatLng(Number(urlMatch[1]), Number(urlMatch[2]), rawTrimmed);
  }

  // Strip optional outer parentheses "(10.85, 76.27)" or leading "@" "@10.85,76.27"
  let trimmed = rawTrimmed;
  if (trimmed.startsWith("(") && trimmed.endsWith(")")) {
    trimmed = trimmed.slice(1, -1).trim();
  } else if (trimmed.startsWith("@")) {
    trimmed = trimmed.slice(1).trim();
  }

  // Explicit labeled format: e.g. "lat: 10.85, lon: 76.27" or "latitude 10.85 longitude 76.27"
  const labeledMatch = trimmed.match(
    /^(?:lat(?:itude)?)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\s*[,;\s]+\s*(?:lon(?:gitude)?|lng)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)$/i
  );
  if (labeledMatch) {
    return validateLatLng(Number(labeledMatch[1]), Number(labeledMatch[2]), rawTrimmed);
  }

  // Reversed explicit labels: "lng: 76.27, lat: 10.85"
  const reversedLabeledMatch = trimmed.match(
    /^(?:lon(?:gitude)?|lng)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\s*[,;\s]+\s*(?:lat(?:itude)?)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)$/i
  );
  if (reversedLabeledMatch) {
    return validateLatLng(Number(reversedLabeledMatch[2]), Number(reversedLabeledMatch[1]), rawTrimmed);
  }

  // Plain numeric pair: "10.8505, 76.2711" or "10.8505 76.2711"
  const plainPair = trimmed.match(/^([+-]?\d+(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d+(?:\.\d+)?)$/);
  if (plainPair) {
    return validateLatLng(Number(plainPair[1]), Number(plainPair[2]), rawTrimmed);
  }

  // DMS, DDM, or degree/hemisphere pairs (e.g. 10°51'01.8"N 76°16'16.0"E or 10.8505° N, 76.2711° E)
  const dmsOutcome = parseDmsOrHemispherePair(trimmed, rawTrimmed);
  if (dmsOutcome) {
    return dmsOutcome;
  }

  // Detect clearly malformed numeric coordinate attempts (e.g. "999, 76.27" or "10.85, abc" or "10.85, 76.27, 12")
  if (/^[+-]?\d+(?:\.\d+)?\s*,/.test(trimmed)) {
    return {
      kind: "invalid",
      error: "Invalid coordinate format. Use decimal Latitude, Longitude (e.g. 10.8505, 76.2711).",
    };
  }

  return { kind: "not_coordinates" };
}

interface ParsedComponent {
  value: number;
  hemisphere?: "N" | "S" | "E" | "W";
}

function parseDmsOrHemispherePair(
  trimmed: string,
  rawTrimmed: string
): CoordinateParseOutcome | null {
  // Matches a single DMS / DDM / degree-or-hemisphere-tagged coordinate token
  const tokenPattern =
    "(?:([NSEW])\\s*)?([+-]?\\d+(?:\\.\\d+)?)(?:\\s*[°º]\\s*(?:(\\d+(?:\\.\\d+)?)\\s*['′’]\\s*(?:(\\d+(?:\\.\\d+)?)\\s*[\"″”]?)?)?|\\s*[°º])?(?:\\s*([NSEW]))?";
  const pairRegex = new RegExp(`^${tokenPattern}\\s*[,;\\s]+\\s*${tokenPattern}$`, "i");
  const match = trimmed.match(pairRegex);
  if (!match) return null;

  const first = buildComponent(match[1], match[2], match[3], match[4], match[5]);
  const second = buildComponent(match[6], match[7], match[8], match[9], match[10]);

  // Require at least one degree/minute/second marker or hemisphere so ordinary "123 456" doesn't match here
  const hasGeoMarkers = /[°º'′’"″”NSEW]/i.test(trimmed);
  if (!hasGeoMarkers) return null;

  if ("error" in first) return { kind: "invalid", error: first.error };
  if ("error" in second) return { kind: "invalid", error: second.error };

  let lat = first.value;
  let lng = second.value;

  const firstAxis = axisOf(first.hemisphere);
  const secondAxis = axisOf(second.hemisphere);
  if (firstAxis && secondAxis && firstAxis === secondAxis) {
    return {
      kind: "invalid",
      error: "Coordinates must include one Latitude (N/S) and one Longitude (E/W).",
    };
  }
  if (firstAxis === "lng" || secondAxis === "lat") {
    lat = second.value;
    lng = first.value;
  }

  return validateLatLng(lat, lng, rawTrimmed);
}

function axisOf(h?: "N" | "S" | "E" | "W"): "lat" | "lng" | null {
  if (h === "N" || h === "S") return "lat";
  if (h === "E" || h === "W") return "lng";
  return null;
}

function buildComponent(
  prefixHemi: string | undefined,
  degStr: string,
  minStr: string | undefined,
  secStr: string | undefined,
  suffixHemi: string | undefined
): ParsedComponent | { error: string } {
  const hemiRaw = (prefixHemi || suffixHemi)?.toUpperCase() as
    | "N"
    | "S"
    | "E"
    | "W"
    | undefined;
  const deg = Number(degStr);
  const min = minStr !== undefined ? Number(minStr) : 0;
  const sec = secStr !== undefined ? Number(secStr) : 0;

  if (!Number.isFinite(deg) || !Number.isFinite(min) || !Number.isFinite(sec)) {
    return { error: "Coordinates must be valid numbers." };
  }
  if (min < 0 || min >= 60) {
    return { error: `Arcminutes (${min}) must be between 0 and 60.` };
  }
  if (sec < 0 || sec >= 60) {
    return { error: `Arcseconds (${sec}) must be between 0 and 60.` };
  }

  const sign = deg < 0 ? -1 : 1;
  let value = sign * (Math.abs(deg) + min / 60 + sec / 3600);
  if (hemiRaw === "S" || hemiRaw === "W") {
    value = -Math.abs(value);
  } else if (hemiRaw === "N" || hemiRaw === "E") {
    value = Math.abs(value);
  }

  return { value, hemisphere: hemiRaw };
}

function validateLatLng(lat: number, lng: number, raw: string): CoordinateParseOutcome {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { kind: "invalid", error: "Coordinates must be valid decimal numbers." };
  }
  if (lat < -90 || lat > 90) {
    return {
      kind: "invalid",
      error: `Latitude (${lat}) must be between -90 and 90 degrees.`,
    };
  }
  if (lng < -180 || lng > 180) {
    return {
      kind: "invalid",
      error: `Longitude (${lng}) must be between -180 and 180 degrees.`,
    };
  }
  return {
    kind: "valid",
    coords: { lat, lng, raw },
  };
}

export function isPointInsideBbox(
  lat: number,
  lng: number,
  bbox: [number, number, number, number] | null | undefined,
  paddingDegrees = 0.02
): boolean {
  if (!bbox) return true;
  const [minLng, minLat, maxLng, maxLat] = bbox;
  return (
    lng >= minLng - paddingDegrees &&
    lng <= maxLng + paddingDegrees &&
    lat >= minLat - paddingDegrees &&
    lat <= maxLat + paddingDegrees
  );
}

const EARTH_RADIUS_METERS = 6371008.8;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeGeodesicDistanceMeters(
  points: Array<{ lat: number; lng: number }>,
  closed = false
): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineDistanceMeters(points[i - 1], points[i]);
  }
  if (closed && points.length >= 3) {
    total += haversineDistanceMeters(points[points.length - 1], points[0]);
  }
  return total;
}

export function computeGeodesicAreaSqMeters(
  points: Array<{ lat: number; lng: number }>
): number {
  if (points.length < 3) return 0;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    total +=
      toRad(p2.lng - p1.lng) *
      (2 + Math.sin(toRad(p1.lat)) + Math.sin(toRad(p2.lat)));
  }
  return Math.abs((total * EARTH_RADIUS_METERS * EARTH_RADIUS_METERS) / 2);
}

export function formatMeasureDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters).toLocaleString("en-IN")} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatMeasureArea(sqMeters: number): string {
  if (sqMeters < 10_000) {
    return `${Math.round(sqMeters).toLocaleString("en-IN")} m²`;
  }
  if (sqMeters < 1_000_000) {
    const acres = sqMeters / 4046.8564224;
    return `${acres.toFixed(2)} acres`;
  }
  return `${(sqMeters / 1_000_000).toFixed(2)} km²`;
}

const KERALA_DISTRICT_ALIASES: Record<string, string> = {
  trivandrum: "thiruvananthapuram",
  calicut: "kozhikode",
  trichur: "thrissur",
  quilon: "kollam",
  alleppey: "alappuzha",
  palghat: "palakkad",
  cannanore: "kannur",
  kasargod: "kasaragod",
  kochi: "ernakulam",
  cochin: "ernakulam",
};

/**
 * Matches a Google Maps Geocoder district/locality name against Kerala districts.
 */
export function matchKeralaDistrictByName<T extends { name: string; slug: string }>(
  rawName: string,
  districts: T[]
): T | null {
  const cleaned = rawName
    .toLowerCase()
    .replace(/\bdistrict\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;

  const canonical = KERALA_DISTRICT_ALIASES[cleaned] || cleaned;
  return (
    districts.find(
      (d) =>
        d.name.toLowerCase() === canonical ||
        d.slug.toLowerCase() === canonical
    ) || null
  );
}

export interface BboxDistrictCandidate {
  name: string;
  slug: string;
  centerLat: number;
  centerLng: number;
  publishedVersion: {
    bboxMinLng: number | null;
    bboxMinLat: number | null;
    bboxMaxLng: number | null;
    bboxMaxLat: number | null;
  } | null;
}

/**
 * Bounding-box / nearest-center fallback for detecting a Kerala district from GPS coordinates
 * when reverse geocoding is unavailable. Returns null if outside Kerala bounds.
 */
export function findDistrictByBbox<T extends BboxDistrictCandidate>(
  lat: number,
  lng: number,
  districts: T[]
): T | null {
  // Coarse Kerala state bounding box guard
  if (lat < 8.1 || lat > 12.9 || lng < 74.8 || lng > 77.55) {
    return null;
  }

  let bestBboxMatch: { district: T; distSq: number } | null = null;
  for (const d of districts) {
    const v = d.publishedVersion;
    if (
      v &&
      v.bboxMinLng !== null &&
      v.bboxMinLat !== null &&
      v.bboxMaxLng !== null &&
      v.bboxMaxLat !== null
    ) {
      if (
        lng >= v.bboxMinLng &&
        lng <= v.bboxMaxLng &&
        lat >= v.bboxMinLat &&
        lat <= v.bboxMaxLat
      ) {
        const dLat = lat - d.centerLat;
        const dLng = lng - d.centerLng;
        const distSq = dLat * dLat + dLng * dLng;
        if (!bestBboxMatch || distSq < bestBboxMatch.distSq) {
          bestBboxMatch = { district: d, distSq };
        }
      }
    }
  }
  if (bestBboxMatch) {
    return bestBboxMatch.district;
  }

  // Nearest district center fallback (within ~0.65 deg)
  let nearest: { district: T; distSq: number } | null = null;
  for (const d of districts) {
    const dLat = lat - d.centerLat;
    const dLng = lng - d.centerLng;
    const distSq = dLat * dLat + dLng * dLng;
    if (!nearest || distSq < nearest.distSq) {
      nearest = { district: d, distSq };
    }
  }
  return nearest && nearest.distSq <= 0.45 ? nearest.district : null;
}
