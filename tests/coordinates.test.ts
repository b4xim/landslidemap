import { describe, expect, it } from "vitest";
import { isPointInsideBbox, parseCoordinateInput } from "@/lib/coordinates";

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
});
