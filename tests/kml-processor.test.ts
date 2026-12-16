import { describe, expect, it } from "vitest";
import { assertSafeXmlContent, convertKmlToGeoJson } from "@/services/kml-processor";
import { resolveFeatureClassification, type HazardClassificationRule } from "@/services/hazard-style";

const SAMPLE_KML = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Idukki Sample</name>
    <Placemark id="zone-1">
      <name>Munnar High Slope</name>
      <ExtendedData>
        <Data name="hazard_level"><value>Very High</value></Data>
        <Data name="zone_id"><value>IDK-01</value></Data>
        <Data name="area_sqkm"><value>2.45</value></Data>
      </ExtendedData>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>
              77.0500,10.0800,0 77.0700,10.0800,0 77.0700,10.1000,0 77.0500,10.1000,0 77.0500,10.0800,0
            </coordinates>
          </LinearRing>
        </outerBoundaryIs>
        <innerBoundaryIs>
          <LinearRing>
            <coordinates>
              77.0550,10.0850,0 77.0600,10.0850,0 77.0600,10.0900,0 77.0550,10.0900,0 77.0550,10.0850,0
            </coordinates>
          </LinearRing>
        </innerBoundaryIs>
      </Polygon>
    </Placemark>
    <Placemark id="zone-2">
      <name>Devikulam Ridge</name>
      <ExtendedData>
        <SchemaData>
          <SimpleData name="hazard_level">Moderate</SimpleData>
        </SchemaData>
      </ExtendedData>
      <MultiGeometry>
        <Polygon>
          <outerBoundaryIs>
            <LinearRing>
              <coordinates>
                77.1000,10.0500 77.1100,10.0500 77.1100,10.0600 77.1000,10.0600
              </coordinates>
            </LinearRing>
          </outerBoundaryIs>
        </Polygon>
      </MultiGeometry>
    </Placemark>
  </Document>
</kml>`;

describe("KML Processor & GeoJSON Conversion", () => {
  it("blocks XML DOCTYPE / XXE declarations", () => {
    const malicious = `<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><kml>&xxe;</kml>`;
    expect(() => assertSafeXmlContent(malicious)).toThrow(/Unsafe XML/);
  });

  it("converts KML Polygon with holes, MultiGeometry, and ExtendedData to GeoJSON", () => {
    const result = convertKmlToGeoJson(SAMPLE_KML);
    expect(result.geojson.type).toBe("FeatureCollection");
    expect(result.geojson.features).toHaveLength(2);
    expect(result.report.polygonCount).toBe(1);
    expect(result.report.multiPolygonCount).toBe(1);
    expect(result.report.bbox).toEqual([77.05, 10.05, 77.11, 10.1]);

    const first = result.geojson.features[0];
    expect(first.geometry.type).toBe("Polygon");
    if (first.geometry.type === "Polygon") {
      // Outer ring + 1 inner hole ring
      expect(first.geometry.coordinates).toHaveLength(2);
    }
    expect(first.properties.hazard_level).toBe("Very High");
    expect(first.properties.zone_id).toBe("IDK-01");
    expect(first.properties.area_sqkm).toBe("2.45");

    // Second placemark auto-closes unclosed ring inside MultiPolygon
    const second = result.geojson.features[1];
    expect(second.geometry.type).toBe("MultiPolygon");
    expect(second.properties.hazard_level).toBe("Moderate");
  });

  it("rejects KML coordinates outside WGS84 bounds", () => {
    const badKml = `<?xml version="1.0"?><kml><Placemark><Polygon><outerBoundaryIs><LinearRing><coordinates>77.0,99.0 77.1,10.0 77.2,10.1 77.0,99.0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></kml>`;
    expect(() => convertKmlToGeoJson(badKml)).toThrow(/No valid geographic features/);
  });

  it("resolves configurable hazard classification styling accurately", () => {
    const rules: HazardClassificationRule[] = [
      {
        id: "1",
        code: "VERY_HIGH",
        label: "Very High Hazard",
        description: null,
        matchValues: ["very high", "vh"],
        fillColor: "#7f1d1d",
        strokeColor: "#450a0a",
        fillOpacity: 0.55,
        strokeWidth: 1.5,
        sortOrder: 1,
        isDefault: false,
      },
      {
        id: "2",
        code: "HIGH",
        label: "High Hazard",
        description: null,
        matchValues: ["high"],
        fillColor: "#dc2626",
        strokeColor: "#991b1b",
        fillOpacity: 0.48,
        strokeWidth: 1.5,
        sortOrder: 2,
        isDefault: false,
      },
      {
        id: "3",
        code: "UNCLASSIFIED",
        label: "Unclassified",
        description: null,
        matchValues: ["unclassified"],
        fillColor: "#64748b",
        strokeColor: "#334155",
        fillOpacity: 0.35,
        strokeWidth: 1,
        sortOrder: 99,
        isDefault: true,
      },
    ];

    // Ensures "Very High" does not mistakenly match "High"
    const vh = resolveFeatureClassification({ hazard_level: "Very High" }, rules, "hazard_level");
    expect(vh?.code).toBe("VERY_HIGH");

    const unknown = resolveFeatureClassification({ name: "Random Sector" }, rules, "hazard_level");
    expect(unknown?.code).toBe("UNCLASSIFIED");
  });

  it("extracts KML PolyStyle colors (aabbggrr), outline flag, and Susceptibi attribute", () => {
    const gsiStyleKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Style id="High"><PolyStyle><color>993030dc</color><outline>0</outline></PolyStyle></Style>
    <Placemark>
      <name>High</name>
      <styleUrl>#High</styleUrl>
      <ExtendedData><Data name="Susceptibi"><value>High</value></Data></ExtendedData>
      <MultiGeometry>
        <Polygon><outerBoundaryIs><LinearRing><coordinates>76.34,11.08 76.35,11.08 76.35,11.09 76.34,11.08</coordinates></LinearRing></outerBoundaryIs></Polygon>
      </MultiGeometry>
    </Placemark>
  </Document>
</kml>`;

    const result = convertKmlToGeoJson(gsiStyleKml);
    expect(result.geojson.features).toHaveLength(1);
    const props = result.geojson.features[0].properties;
    expect(props.Susceptibi).toBe("High");
    expect(props._kml_fill_color).toBe("#dc3030");
    expect(props._kml_fill_opacity).toBe(0.6);
    expect(props._kml_stroke_weight).toBe(0);
    expect(result.report.attributeKeys).not.toContain("_kml_fill_color");
  });

  it("rounds coordinates only when coordDecimals option is supplied", () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Placemark>
    <Polygon><outerBoundaryIs><LinearRing><coordinates>
      77.123456789,9.123456789 77.223456789,9.123456789 77.223456789,9.223456789 77.123456789,9.123456789
    </coordinates></LinearRing></outerBoundaryIs></Polygon>
  </Placemark>
</kml>`;

    const raw = convertKmlToGeoJson(kml);
    const rounded = convertKmlToGeoJson(kml, { coordDecimals: 5 });

    const rawRing = raw.geojson.features[0].geometry.type === "Polygon"
      ? raw.geojson.features[0].geometry.coordinates[0]
      : [];
    const roundedRing = rounded.geojson.features[0].geometry.type === "Polygon"
      ? rounded.geojson.features[0].geometry.coordinates[0]
      : [];

    expect(rawRing[0]).toEqual([77.123457, 9.123457]);
    expect(roundedRing[0]).toEqual([77.12346, 9.12346]);
    expect(rounded.report.warnings.some((w) => w.includes("5 decimal places"))).toBe(true);
  });
});
