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
 * Parses direct decimal coordinate inputs in the unified search field:
 * - "10.8505, 76.2711"
 * - "10.8505 76.2711"
 * - "lat: 10.8505, lng: 76.2711" / "latitude 10.8505 longitude 76.2711"
 * Coordinate order is strictly Latitude, Longitude.
 */
export function parseCoordinateInput(input: string): CoordinateParseOutcome {
  const trimmed = input.trim();
  if (!trimmed) return { kind: "not_coordinates" };

  // Explicit labeled format: e.g. "lat: 10.85, lon: 76.27" or "latitude 10.85 longitude 76.27"
  const labeledMatch = trimmed.match(
    /^(?:lat(?:itude)?)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\s*[,;\s]+\s*(?:lon(?:gitude)?|lng)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)$/i
  );
  if (labeledMatch) {
    return validateLatLng(Number(labeledMatch[1]), Number(labeledMatch[2]), trimmed);
  }

  // Reversed explicit labels: "lng: 76.27, lat: 10.85"
  const reversedLabeledMatch = trimmed.match(
    /^(?:lon(?:gitude)?|lng)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\s*[,;\s]+\s*(?:lat(?:itude)?)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)$/i
  );
  if (reversedLabeledMatch) {
    return validateLatLng(Number(reversedLabeledMatch[2]), Number(reversedLabeledMatch[1]), trimmed);
  }

  // Plain numeric pair: "10.8505, 76.2711" or "10.8505 76.2711"
  const plainPair = trimmed.match(/^([+-]?\d+(?:\.\d+)?)\s*[,\s]\s*([+-]?\d+(?:\.\d+)?)$/);
  if (plainPair) {
    return validateLatLng(Number(plainPair[1]), Number(plainPair[2]), trimmed);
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
