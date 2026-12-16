import type { GeoJsonFeatureCollection } from "@/services/kml-processor";
import type { HazardClassificationRule } from "@/services/hazard-style";

export interface DistrictSummary {
  id: string;
  name: string;
  slug: string;
  code: string;
  centerLat: number;
  centerLng: number;
  defaultZoom: number;
  isPublished: boolean;
  datasetTitle: string | null;
  sourceAttribution: string | null;
  publishedVersion: {
    id: string;
    versionNumber: number;
    publicationDate: string | null;
    publishedAt: string | null;
    featureCount: number;
    bboxMinLng: number | null;
    bboxMinLat: number | null;
    bboxMaxLng: number | null;
    bboxMaxLat: number | null;
  } | null;
}

export interface LegendSummaryItem {
  label: string;
  color: string;
  opacity: number;
}

export interface LoadedDistrictDataset {
  renderMode?: "geojson" | "tiled";
  legendItems?: LegendSummaryItem[];
  district: {
    id: string;
    name: string;
    slug: string;
    code: string;
    centerLat: number;
    centerLng: number;
    defaultZoom: number;
  };
  metadata: {
    datasetTitle: string;
    sourceAttribution: string | null;
    versionId: string;
    versionNumber: number;
    status: string;
    publicationDate: string | null;
    publishedAt: string | null;
    featureCount: number;
    bbox: [number, number, number, number] | null;
  };
  styling: {
    hazardAttributeKey: string;
    classifications: HazardClassificationRule[];
  };
  geojson: GeoJsonFeatureCollection;
}

export interface SelectedLocationMarker {
  lat: number;
  lng: number;
  label: string;
  sublabel?: string;
  source: "place" | "coordinates";
}

export interface UserLocationState {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
}

export interface SelectedPolygonInfo {
  classification: HazardClassificationRule | null;
  properties: Record<string, unknown>;
}

export interface UserKmlOverlay {
  filename: string;
  geojson: GeoJsonFeatureCollection;
  bbox: [number, number, number, number] | null;
  featureCount: number;
  pointCount: number;
  connectPoints: boolean;
  visible: boolean;
}

export type BaseMapType = "roadmap" | "satellite";

export interface MapProviderHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fitBounds: (bbox: [number, number, number, number]) => void;
  panTo: (lat: number, lng: number, zoom?: number) => void;
}
