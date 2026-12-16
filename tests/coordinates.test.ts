import { describe, expect, it } from "vitest";
import {
  computeGeodesicAreaSqMeters,
  computeGeodesicDistanceMeters,
  findDistrictByBbox,
  formatMeasureArea,
  formatMeasureDistance,
  isPointInsideBbox,
  matchKeralaDistrictByName,
  parseCoordinateInput,
} from "@/lib/coordinates";

describe("Coordinate Search & Validation", () => {
  it("parses comma-separated decimal coordinates (lat, lng)", () => {
    const res = parseCoordinateInput("10.8505, 76.2711");
    expect(res.kind).toBe("valid");
    if (res.kind === "valid") {
      expect(res.coords.lat).toBeCloseTo(10.8505, 4);
      expect(res.coords.lng).toBeCloseTo(76.2711, 4);
    }
  });

  it("parses space-separated coordinates", () => {
    const res = parseCoordinateInput("9.8495 77.1025");
    expect(res.kind).toBe("valid");
    if (res.kind === "valid") {
      expect(res.coords.lat).toBeCloseTo(9.8495, 4);
      expect(res.coords.lng).toBeCloseTo(77.1025, 4);
    }
  });

  it("parses explicit latitude/longitude labels", () => {
    const res = parseCoordinateInput("lat: 11.6854, lng: 76.1320");
    expect(res.kind).toBe("valid");
    if (res.kind === "valid") {
      expect(res.coords.lat).toBeCloseTo(11.6854, 4);
      expect(res.coords.lng).toBeCloseTo(76.132, 4);
    }
  });

  it("rejects out-of-range latitude", () => {
    const res = parseCoordinateInput("95.12, 76.27");
    expect(res.kind).toBe("invalid");
    if (res.kind === "invalid") {
      expect(res.error).toContain("Latitude");
    }
  });

  it("rejects out-of-range longitude", () => {
    const res = parseCoordinateInput("10.85, 185.5");
    expect(res.kind).toBe("invalid");
    if (res.kind === "invalid") {
      expect(res.error).toContain("Longitude");
    }
  });

  it("returns not_coordinates for place-name queries like Munnar or Idukki", () => {
    expect(parseCoordinateInput("Munnar, Kerala").kind).toBe("not_coordinates");
    expect(parseCoordinateInput("Kattappana Town").kind).toBe("not_coordinates");
  });

  it("detects points outside selected district bounding box", () => {
    const idukkiBbox: [number, number, number, number] = [76.6, 9.4, 77.4, 10.3];
    expect(isPointInsideBbox(9.85, 77.1, idukkiBbox)).toBe(true);
    // Point in Wayanad or outside Kerala (Bengaluru)
    expect(isPointInsideBbox(11.68, 76.13, idukkiBbox)).toBe(false);
    expect(isPointInsideBbox(12.9716, 77.5946, idukkiBbox)).toBe(false);
  });

  it("computes geodesic distance, closed-loop area, and readable formatting", () => {
    const line = [
      { lat: 10.0, lng: 76.0 },
      { lat: 10.0, lng: 76.01 },
    ];
    const dist = computeGeodesicDistanceMeters(line, false);
    // ~1.095 km at 10°N for 0.01° longitude
    expect(dist).toBeGreaterThan(1050);
    expect(dist).toBeLessThan(1150);
    expect(formatMeasureDistance(850)).toBe("850 m");
    expect(formatMeasureDistance(dist)).toMatch(/km$/);

    const square = [
      { lat: 10.0, lng: 76.0 },
      { lat: 10.0, lng: 76.01 },
      { lat: 10.01, lng: 76.01 },
      { lat: 10.01, lng: 76.0 },
    ];
    const closedPerimeter = computeGeodesicDistanceMeters(square, true);
    expect(closedPerimeter).toBeGreaterThan(4300);
    expect(closedPerimeter).toBeLessThan(4500);

    const area = computeGeodesicAreaSqMeters(square);
    // ~1.095 km * 1.112 km ≈ 1.22 km²
    expect(area).toBeGreaterThan(1_180_000);
    expect(area).toBeLessThan(1_260_000);
    expect(formatMeasureArea(area)).toMatch(/km²$/);
    expect(formatMeasureArea(25_000)).toMatch(/acres$/);
    expect(formatMeasureArea(250)).toMatch(/m²$/);
  });

  it("parses DMS, DDM, degree/hemisphere, wrapped, and Google Maps URL coordinates", () => {
    const dms = parseCoordinateInput(`10°51'01.8"N 76°16'16.0"E`);
    expect(dms.kind).toBe("valid");
    if (dms.kind === "valid") {
      expect(dms.coords.lat).toBeCloseTo(10.8505, 4);
      expect(dms.coords.lng).toBeCloseTo(76.2711, 4);
    }

    const ddm = parseCoordinateInput(`10° 51.03' N, 76° 16.266' E`);
    expect(ddm.kind).toBe("valid");
    if (ddm.kind === "valid") {
      expect(ddm.coords.lat).toBeCloseTo(10.8505, 4);
      expect(ddm.coords.lng).toBeCloseTo(76.2711, 4);
    }

    const degHemi = parseCoordinateInput("10.8505° N, 76.2711° E");
    expect(degHemi.kind).toBe("valid");
    if (degHemi.kind === "valid") {
      expect(degHemi.coords.lat).toBeCloseTo(10.8505, 4);
      expect(degHemi.coords.lng).toBeCloseTo(76.2711, 4);
    }

    const swappedHemi = parseCoordinateInput("76.2711° E, 10.8505° N");
    expect(swappedHemi.kind).toBe("valid");
    if (swappedHemi.kind === "valid") {
      expect(swappedHemi.coords.lat).toBeCloseTo(10.8505, 4);
      expect(swappedHemi.coords.lng).toBeCloseTo(76.2711, 4);
    }

    const wrapped = parseCoordinateInput("(10.8505, 76.2711)");
    expect(wrapped.kind).toBe("valid");
    if (wrapped.kind === "valid") {
      expect(wrapped.coords.lat).toBeCloseTo(10.8505, 4);
      expect(wrapped.coords.lng).toBeCloseTo(76.2711, 4);
    }

    const url = parseCoordinateInput("https://www.google.com/maps/@10.8505,76.2711,15z");
    expect(url.kind).toBe("valid");
    if (url.kind === "valid") {
      expect(url.coords.lat).toBeCloseTo(10.8505, 4);
      expect(url.coords.lng).toBeCloseTo(76.2711, 4);
    }

    const badMin = parseCoordinateInput(`10°75'00"N 76°16'00"E`);
    expect(badMin.kind).toBe("invalid");
  });

  it("matches Kerala districts by geocoder name/alias and bounding-box fallback", () => {
    const sampleDistricts = [
      {
        name: "Malappuram",
        slug: "malappuram",
        centerLat: 11.07,
        centerLng: 76.07,
        publishedVersion: {
          bboxMinLng: 75.8,
          bboxMinLat: 10.7,
          bboxMaxLng: 76.5,
          bboxMaxLat: 11.4,
        },
      },
      {
        name: "Kozhikode",
        slug: "kozhikode",
        centerLat: 11.26,
        centerLng: 75.78,
        publishedVersion: {
          bboxMinLng: 75.5,
          bboxMinLat: 11.15,
          bboxMaxLng: 76.1,
          bboxMaxLat: 11.75,
        },
      },
      {
        name: "Ernakulam",
        slug: "ernakulam",
        centerLat: 9.98,
        centerLng: 76.29,
        publishedVersion: null,
      },
    ];

    expect(matchKeralaDistrictByName("Malappuram District", sampleDistricts)?.slug).toBe("malappuram");
    expect(matchKeralaDistrictByName("Calicut", sampleDistricts)?.slug).toBe("kozhikode");
    expect(matchKeralaDistrictByName("Kochi", sampleDistricts)?.slug).toBe("ernakulam");

    expect(findDistrictByBbox(11.05, 76.08, sampleDistricts)?.slug).toBe("malappuram");
    // Outside Kerala (Bengaluru)
    expect(findDistrictByBbox(12.9716, 77.5946, sampleDistricts)).toBeNull();
  });
});
