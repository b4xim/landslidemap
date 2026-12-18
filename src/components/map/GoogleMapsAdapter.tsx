"use client";

import React, { useEffect, useImperativeHandle, useRef } from "react";
import { Map as GoogleMap, useMap } from "@vis.gl/react-google-maps";
import { remapHazardColor, resolveFeatureClassification } from "@/services/hazard-style";
import type {
  BaseMapType,
  LoadedDistrictDataset,
  MapProviderHandle,
  SelectedLocationMarker,
  SelectedPolygonInfo,
  UserKmlOverlay,
  UserLocationState,
} from "./types";

const MAP_PIN_SVG_PATH =
  "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z";

interface GoogleMapsAdapterProps {
  dataset: LoadedDistrictDataset | null;
  selectedDistrict?: { centerLat: number; centerLng: number; defaultZoom: number } | null;
  previewVersionId?: string;
  overlayVisible: boolean;
  userKmlOverlay: UserKmlOverlay | null;
  mapType: BaseMapType;
  searchMarker: SelectedLocationMarker | null;
  userLocation: UserLocationState | null;
  measureActive: boolean;
  measureMode: "distance" | "circle";
  measurePoints: Array<{ lat: number; lng: number }>;
  measureClosed: boolean;
  circleCenter: { lat: number; lng: number } | null;
  circleRadiusMeters: number;
  onAddMeasurePoint: (pt: { lat: number; lng: number }) => void;
  onSetCircleCenter: (pt: { lat: number; lng: number }) => void;
  onUpdateCircle: (center: { lat: number; lng: number }, radiusMeters: number) => void;
  onSelectPolygon: (info: SelectedPolygonInfo | null) => void;
  mapRef: React.RefObject<MapProviderHandle | null>;
  skipDatasetFitRef?: React.MutableRefObject<boolean>;
}

function tileToBbox(x: number, y: number, z: number): [number, number, number, number] {
  const n = Math.pow(2, z);
  const minLng = (x / n) * 360 - 180;
  const maxLng = ((x + 1) / n) * 360 - 180;
  const latRad1 = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / n)));
  const latRad2 = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  return [minLng, (latRad1 * 180) / Math.PI, maxLng, (latRad2 * 180) / Math.PI];
}

function bboxesOverlap(
  a: [number, number, number, number],
  b: [number, number, number, number]
): boolean {
  return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
}

function GoogleMapInner({
  dataset,
  selectedDistrict,
  previewVersionId,
  overlayVisible,
  userKmlOverlay,
  mapType,
  searchMarker,
  userLocation,
  measureActive,
  measureMode,
  measurePoints,
  measureClosed,
  circleCenter,
  circleRadiusMeters,
  onAddMeasurePoint,
  onSetCircleCenter,
  onUpdateCircle,
  onSelectPolygon,
  mapRef,
  skipDatasetFitRef,
}: GoogleMapsAdapterProps) {
  const map = useMap();
  const dataLayerRef = useRef<google.maps.Data | null>(null);
  const userKmlLayerRef = useRef<google.maps.Data | null>(null);
  const userKmlClickRef = useRef<google.maps.MapsEventListener | null>(null);
  const tileOverlayRef = useRef<google.maps.ImageMapType | null>(null);
  const overlayVisibleRef = useRef(overlayVisible);
  overlayVisibleRef.current = overlayVisible;
  const measureActiveRef = useRef(measureActive);
  measureActiveRef.current = measureActive;
  const measureModeRef = useRef(measureMode);
  measureModeRef.current = measureMode;
  const circleCenterRef = useRef(circleCenter);
  circleCenterRef.current = circleCenter;
  const onMeasureTapRef = useRef<(pt: { lat: number; lng: number }) => void>(() => {});
  onMeasureTapRef.current = (pt) => {
    if (measureModeRef.current === "circle") {
      if (!circleCenterRef.current) {
        onSetCircleCenter(pt);
      }
    } else {
      onAddMeasurePoint(pt);
    }
  };
  const searchMarkerRef = useRef<google.maps.Marker | null>(null);
  const userMarkerRef = useRef<google.maps.Marker | null>(null);
  const accuracyCircleRef = useRef<google.maps.Circle | null>(null);
  const measureLineRef = useRef<google.maps.Polyline | null>(null);
  const measurePolyRef = useRef<google.maps.Polygon | null>(null);
  const measureMarkersRef = useRef<google.maps.Marker[]>([]);
  const measureCircleRef = useRef<google.maps.Circle | null>(null);
  const measureCircleCenterMarkerRef = useRef<google.maps.Marker | null>(null);
  const suppressCircleSyncRef = useRef(false);
  const measureClickRef = useRef<google.maps.MapsEventListener | null>(null);
  const clickListenerRef = useRef<google.maps.MapsEventListener | null>(null);
  const mapClickListenerRef = useRef<google.maps.MapsEventListener | null>(null);

  useImperativeHandle(
    mapRef,
    () => ({
      zoomIn: () => {
        if (!map) return;
        map.setZoom((map.getZoom() ?? 9) + 1);
      },
      zoomOut: () => {
        if (!map) return;
        map.setZoom(Math.max(3, (map.getZoom() ?? 9) - 1));
      },
      fitBounds: (bbox) => {
        if (!map) return;
        const bounds = new google.maps.LatLngBounds(
          { lat: bbox[1], lng: bbox[0] },
          { lat: bbox[3], lng: bbox[2] }
        );
        map.fitBounds(bounds, 36);
      },
      panTo: (lat, lng, zoom) => {
        if (!map) return;
        map.panTo({ lat, lng });
        if (zoom !== undefined) {
          map.setZoom(zoom);
        }
      },
    }),
    [map]
  );

  // Sync base map type (roadmap/terrain vs hybrid satellite)
  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapType === "satellite" ? "hybrid" : "roadmap");
  }, [map, mapType]);

  // Separate GeoJSON Data Layer OR Tiled Canvas Overlay for large districts
  useEffect(() => {
    if (!map) return;

    if (!dataLayerRef.current) {
      dataLayerRef.current = new google.maps.Data({ map });
    }
    const dataLayer = dataLayerRef.current;

    const removeTileOverlay = () => {
      if (!tileOverlayRef.current) return;
      const arr = map.overlayMapTypes.getArray();
      for (let i = arr.length - 1; i >= 0; i--) {
        if (arr[i] === tileOverlayRef.current) {
          map.overlayMapTypes.removeAt(i);
        }
      }
      tileOverlayRef.current = null;
    };

    // Clear previous features & listeners safely
    const existingFeatures: google.maps.Data.Feature[] = [];
    dataLayer.forEach((feature) => existingFeatures.push(feature));
    for (const feature of existingFeatures) {
      dataLayer.remove(feature);
    }
    if (clickListenerRef.current) {
      google.maps.event.removeListener(clickListenerRef.current);
      clickListenerRef.current = null;
    }
    if (mapClickListenerRef.current) {
      google.maps.event.removeListener(mapClickListenerRef.current);
      mapClickListenerRef.current = null;
    }
    removeTileOverlay();

    if (!dataset) {
      dataLayer.setMap(null);
      if (selectedDistrict) {
        map.panTo({ lat: selectedDistrict.centerLat, lng: selectedDistrict.centerLng });
        map.setZoom(selectedDistrict.defaultZoom);
      }
      return;
    }

    if (dataset.renderMode === "tiled") {
      dataLayer.setMap(null);
      const slug = dataset.district.slug;
      const bbox = dataset.metadata.bbox;
      const versionId = dataset.metadata.versionId;
      const query = previewVersionId
        ? `?v=${encodeURIComponent(versionId)}&s=2&previewVersionId=${encodeURIComponent(previewVersionId)}`
        : `?v=${encodeURIComponent(versionId)}&s=2`;

      const customTileLayer = new google.maps.ImageMapType({
        tileSize: new google.maps.Size(256, 256),
        maxZoom: 20,
        minZoom: 0,
        name: "Landslide Hazard Zones",
        getTileUrl(coord, zoom) {
          if (!coord || zoom < 0) return "";
          const maxCoord = 1 << zoom;
          if (coord.y < 0 || coord.y >= maxCoord) return "";
          const normX = ((coord.x % maxCoord) + maxCoord) % maxCoord;

          if (bbox && !bboxesOverlap(tileToBbox(normX, coord.y, zoom), bbox)) {
            return "";
          }

          return `/api/districts/${encodeURIComponent(slug)}/tiles/${zoom}/${normX}/${coord.y}${query}`;
        },
      });

      tileOverlayRef.current = customTileLayer;
      if (overlayVisibleRef.current) {
        map.overlayMapTypes.push(customTileLayer);
      }

      mapClickListenerRef.current = map.addListener(
        "click",
        async (event: google.maps.MapMouseEvent) => {
          if (measureActiveRef.current || !event.latLng || !overlayVisibleRef.current) return;
          const lat = event.latLng.lat();
          const lng = event.latLng.lng();
          try {
            const inspectQuery = previewVersionId
              ? `&previewVersionId=${encodeURIComponent(previewVersionId)}`
              : "";
            const res = await fetch(
              `/api/districts/${encodeURIComponent(slug)}/inspect?lat=${lat}&lng=${lng}${inspectQuery}`
            );
            if (!res.ok) return;
            const data = (await res.json()) as {
              hit?: boolean;
              classification?: SelectedPolygonInfo["classification"];
              properties?: Record<string, unknown>;
            };
            if (data.hit && data.properties) {
              onSelectPolygon({
                classification: data.classification ?? null,
                properties: data.properties,
              });
            } else {
              onSelectPolygon(null);
            }
          } catch {
            // Ignore transient inspect errors
          }
        }
      );
    } else {
      dataLayer.addGeoJson(dataset.geojson as unknown as object);
      dataLayer.setMap(overlayVisibleRef.current ? map : null);

      dataLayer.setStyle((feature) => {
        const props: Record<string, unknown> = {};
        feature.forEachProperty((val, key) => {
          props[key] = val;
        });
        const kmlFill = typeof props._kml_fill_color === "string" ? props._kml_fill_color : null;
        const kmlOpacity = typeof props._kml_fill_opacity === "number" ? props._kml_fill_opacity : null;
        const kmlStroke = typeof props._kml_stroke_color === "string" ? props._kml_stroke_color : null;
        const kmlWeight = typeof props._kml_stroke_weight === "number" ? props._kml_stroke_weight : null;

        if (kmlFill) {
          const mappedFill = remapHazardColor(kmlFill);
          return {
            fillColor: mappedFill,
            fillOpacity: kmlOpacity ?? 0.55,
            strokeColor: kmlStroke ? remapHazardColor(kmlStroke) : mappedFill,
            strokeWeight: kmlWeight !== null ? kmlWeight : 0.75,
            clickable: true,
          };
        }

        const matched = resolveFeatureClassification(
          props,
          dataset.styling.classifications,
          dataset.styling.hazardAttributeKey
        );
        return {
          fillColor: matched?.fillColor ?? "#64748b",
          fillOpacity: matched?.fillOpacity ?? 0.4,
          strokeColor: matched?.strokeColor ?? "#334155",
          strokeWeight: matched?.strokeWidth ?? 1.2,
          clickable: true,
        };
      });

      clickListenerRef.current = dataLayer.addListener(
        "click",
        (event: google.maps.Data.MouseEvent) => {
          if (measureActiveRef.current) {
            if (event.latLng) {
              onMeasureTapRef.current({ lat: event.latLng.lat(), lng: event.latLng.lng() });
            }
            return;
          }
          const props: Record<string, unknown> = {};
          event.feature.forEachProperty((val, key) => {
            props[key] = val;
          });
          const id = event.feature.getId();
          if (id !== undefined && !props.zone_id) {
            props._feature_id = String(id);
          }
          const matched = resolveFeatureClassification(
            props,
            dataset.styling.classifications,
            dataset.styling.hazardAttributeKey
          );
          onSelectPolygon({
            classification: matched,
            properties: props,
          });
        }
      );
    }

    if (skipDatasetFitRef?.current) {
      skipDatasetFitRef.current = false;
    } else if (dataset.metadata.bbox) {
      const [minLng, minLat, maxLng, maxLat] = dataset.metadata.bbox;
      const bounds = new google.maps.LatLngBounds(
        { lat: minLat, lng: minLng },
        { lat: maxLat, lng: maxLng }
      );
      map.fitBounds(bounds, 36);
    } else {
      map.panTo({ lat: dataset.district.centerLat, lng: dataset.district.centerLng });
      map.setZoom(dataset.district.defaultZoom);
    }

    return () => {
      if (clickListenerRef.current) {
        google.maps.event.removeListener(clickListenerRef.current);
        clickListenerRef.current = null;
      }
      if (mapClickListenerRef.current) {
        google.maps.event.removeListener(mapClickListenerRef.current);
        mapClickListenerRef.current = null;
      }
      removeTileOverlay();
    };
  }, [map, dataset, selectedDistrict, previewVersionId, onSelectPolygon, onAddMeasurePoint, skipDatasetFitRef]);

  // Toggle hazard overlay visibility without reloading GeoJSON or tiles
  useEffect(() => {
    if (!map) return;
    if (dataset?.renderMode === "tiled") {
      dataLayerRef.current?.setMap(null);
      const layer = tileOverlayRef.current;
      if (!layer) return;
      const arr = map.overlayMapTypes.getArray();
      const idx = arr.indexOf(layer);
      if (overlayVisible && idx === -1) {
        map.overlayMapTypes.push(layer);
      } else if (!overlayVisible && idx !== -1) {
        map.overlayMapTypes.removeAt(idx);
      }
      return;
    }

    if (dataLayerRef.current) {
      dataLayerRef.current.setMap(dataset && overlayVisible ? map : null);
    }
  }, [map, dataset, overlayVisible]);

  // Separate Client-Only User KML Layer (never stored on server)
  useEffect(() => {
    if (!map) return;
    if (!userKmlLayerRef.current) {
      userKmlLayerRef.current = new google.maps.Data({ map });
    }
    const userLayer = userKmlLayerRef.current;

    const existing: google.maps.Data.Feature[] = [];
    userLayer.forEach((f) => existing.push(f));
    for (const f of existing) {
      userLayer.remove(f);
    }
    if (userKmlClickRef.current) {
      google.maps.event.removeListener(userKmlClickRef.current);
      userKmlClickRef.current = null;
    }

    if (!userKmlOverlay) {
      userLayer.setMap(null);
      return;
    }

    userLayer.addGeoJson(userKmlOverlay.geojson as unknown as object);
    userLayer.setMap(userKmlOverlay.visible ? map : null);

    userLayer.setStyle((feature) => {
      const props: Record<string, unknown> = {};
      feature.forEachProperty((val, key) => {
        props[key] = val;
      });

      const kmlFill = typeof props._kml_fill_color === "string" ? props._kml_fill_color : null;
      const kmlOpacity = typeof props._kml_fill_opacity === "number" ? props._kml_fill_opacity : null;
      const kmlStroke = typeof props._kml_stroke_color === "string" ? props._kml_stroke_color : null;
      const kmlWeight = typeof props._kml_stroke_weight === "number" ? props._kml_stroke_weight : null;

      return {
        fillColor: kmlFill ?? "#0284c7",
        fillOpacity: kmlOpacity ?? 0.28,
        strokeColor: kmlStroke ?? "#38bdf8",
        strokeWeight: kmlWeight !== null && kmlWeight > 0 ? kmlWeight : 2,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 5.5,
          fillColor: "#0ea5e9",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 1.8,
        },
        clickable: true,
        zIndex: 50,
      };
    });

    userKmlClickRef.current = userLayer.addListener(
      "click",
      (event: google.maps.Data.MouseEvent) => {
        if (measureActiveRef.current) {
          if (event.latLng) {
            onMeasureTapRef.current({ lat: event.latLng.lat(), lng: event.latLng.lng() });
          }
          return;
        }
        const props: Record<string, unknown> = {
          Uploaded_KML: userKmlOverlay.filename,
        };
        event.feature.forEachProperty((val, key) => {
          props[key] = val;
        });
        onSelectPolygon({
          classification: null,
          properties: props,
        });
      }
    );

    return () => {
      if (userKmlClickRef.current) {
        google.maps.event.removeListener(userKmlClickRef.current);
        userKmlClickRef.current = null;
      }
    };
  }, [map, userKmlOverlay, onSelectPolygon, onAddMeasurePoint]);

  // Search / Coordinate Marker (distinct from hazard polygons)
  useEffect(() => {
    if (!map) return;
    if (searchMarkerRef.current) {
      searchMarkerRef.current.setMap(null);
      searchMarkerRef.current = null;
    }

    if (!searchMarker) return;

    const marker = new google.maps.Marker({
      map,
      position: { lat: searchMarker.lat, lng: searchMarker.lng },
      title: searchMarker.label,
      zIndex: 999,
      icon: {
        path: MAP_PIN_SVG_PATH,
        scale: 1.55,
        anchor: new google.maps.Point(12, 22),
        fillColor: "#25439a",
        fillOpacity: 1,
        strokeColor: "#ffffff",
        strokeWeight: 1.8,
      },
    });

    searchMarkerRef.current = marker;
    return () => {
      marker.setMap(null);
    };
  }, [map, searchMarker]);

  // User Current Location Marker + Accuracy Circle
  useEffect(() => {
    if (!map) return;
    if (userMarkerRef.current) {
      userMarkerRef.current.setMap(null);
      userMarkerRef.current = null;
    }
    if (accuracyCircleRef.current) {
      accuracyCircleRef.current.setMap(null);
      accuracyCircleRef.current = null;
    }

    if (!userLocation) return;

    const marker = new google.maps.Marker({
      map,
      position: { lat: userLocation.lat, lng: userLocation.lng },
      title: "Your Current Location",
      zIndex: 1000,
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 8,
        fillColor: "#1a73e8",
        fillOpacity: 1,
        strokeColor: "#ffffff",
        strokeWeight: 3,
      },
    });
    userMarkerRef.current = marker;

    if (userLocation.accuracyMeters && userLocation.accuracyMeters > 0) {
      const circle = new google.maps.Circle({
        map,
        center: { lat: userLocation.lat, lng: userLocation.lng },
        radius: userLocation.accuracyMeters,
        fillColor: "#0284c7",
        fillOpacity: 0.12,
        strokeColor: "#0284c7",
        strokeOpacity: 0.45,
        strokeWeight: 1,
        clickable: false,
      });
      accuracyCircleRef.current = circle;
    }

    return () => {
      marker.setMap(null);
      if (accuracyCircleRef.current) accuracyCircleRef.current.setMap(null);
    };
  }, [map, userLocation]);

  // Google Maps-style Measure Tool (Cursor + Click Listener)
  useEffect(() => {
    if (!map) return;
    if (measureClickRef.current) {
      google.maps.event.removeListener(measureClickRef.current);
      measureClickRef.current = null;
    }

    map.setOptions({
      draggableCursor:
        measureActive && (measureMode === "distance" || !circleCenter) ? "crosshair" : null,
    });

    if (measureActive) {
      measureClickRef.current = map.addListener("click", (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        onMeasureTapRef.current({ lat: e.latLng.lat(), lng: e.latLng.lng() });
      });
    }

    return () => {
      map.setOptions({ draggableCursor: null });
      if (measureClickRef.current) {
        google.maps.event.removeListener(measureClickRef.current);
        measureClickRef.current = null;
      }
    };
  }, [map, measureActive, measureMode, circleCenter]);

  // Measure Tool Polyline, Optional Closed Polygon & Vertex Nodes
  useEffect(() => {
    if (!map) return;

    if (measureLineRef.current) {
      measureLineRef.current.setMap(null);
      measureLineRef.current = null;
    }
    if (measurePolyRef.current) {
      measurePolyRef.current.setMap(null);
      measurePolyRef.current = null;
    }
    for (const m of measureMarkersRef.current) {
      m.setMap(null);
    }
    measureMarkersRef.current = [];

    if (measurePoints.length === 0) return;

    if (measureClosed && measurePoints.length >= 3) {
      measurePolyRef.current = new google.maps.Polygon({
        map,
        paths: measurePoints,
        geodesic: true,
        fillColor: "#38bdf8",
        fillOpacity: 0.2,
        strokeColor: "#38bdf8",
        strokeWeight: 2.5,
        clickable: false,
        zIndex: 1100,
      });
    } else if (measurePoints.length >= 2) {
      measureLineRef.current = new google.maps.Polyline({
        map,
        path: measurePoints,
        geodesic: true,
        strokeColor: "#38bdf8",
        strokeOpacity: 0.95,
        strokeWeight: 3,
        clickable: false,
        zIndex: 1100,
      });
    }

    measureMarkersRef.current = measurePoints.map((pt, idx) => {
      return new google.maps.Marker({
        map,
        position: pt,
        zIndex: 1101,
        clickable: false,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: idx === 0 ? 6 : 4.5,
          fillColor: "#ffffff",
          fillOpacity: 1,
          strokeColor: "#25439a",
          strokeWeight: 2.5,
        },
      });
    });

    return () => {
      if (measureLineRef.current) measureLineRef.current.setMap(null);
      if (measurePolyRef.current) measurePolyRef.current.setMap(null);
      for (const m of measureMarkersRef.current) m.setMap(null);
    };
  }, [map, measurePoints, measureClosed]);

  // Measure Tool Circle Mode (Editable / Draggable Radius Circle)
  useEffect(() => {
    if (!map) return;

    if (!circleCenter || measureMode !== "circle") {
      if (measureCircleRef.current) {
        measureCircleRef.current.setMap(null);
        measureCircleRef.current = null;
      }
      if (measureCircleCenterMarkerRef.current) {
        measureCircleCenterMarkerRef.current.setMap(null);
        measureCircleCenterMarkerRef.current = null;
      }
      return;
    }

    if (!measureCircleRef.current) {
      const circle = new google.maps.Circle({
        map,
        center: circleCenter,
        radius: circleRadiusMeters,
        editable: true,
        draggable: true,
        fillColor: "#38bdf8",
        fillOpacity: 0.16,
        strokeColor: "#38bdf8",
        strokeOpacity: 0.95,
        strokeWeight: 2,
        zIndex: 1100,
      });

      const centerMarker = new google.maps.Marker({
        map,
        position: circleCenter,
        clickable: false,
        zIndex: 1101,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 5,
          fillColor: "#ffffff",
          fillOpacity: 1,
          strokeColor: "#25439a",
          strokeWeight: 2.5,
        },
      });

      const emitChange = () => {
        if (suppressCircleSyncRef.current) return;
        const c = circle.getCenter();
        const r = circle.getRadius();
        if (!c || !Number.isFinite(r)) return;
        const nextCenter = { lat: c.lat(), lng: c.lng() };
        centerMarker.setPosition(nextCenter);
        onUpdateCircle(nextCenter, Math.max(1, Math.round(r)));
      };

      const radiusListener = circle.addListener("radius_changed", emitChange);
      const centerListener = circle.addListener("center_changed", emitChange);

      measureCircleRef.current = circle;
      measureCircleCenterMarkerRef.current = centerMarker;

      return () => {
        google.maps.event.removeListener(radiusListener);
        google.maps.event.removeListener(centerListener);
        circle.setMap(null);
        centerMarker.setMap(null);
        measureCircleRef.current = null;
        measureCircleCenterMarkerRef.current = null;
      };
    }

    // Sync typed radius or external center changes without feedback loop
    const existing = measureCircleRef.current;
    const curC = existing.getCenter();
    const curR = existing.getRadius();
    suppressCircleSyncRef.current = true;
    if (
      !curC ||
      Math.abs(curC.lat() - circleCenter.lat) > 1e-6 ||
      Math.abs(curC.lng() - circleCenter.lng) > 1e-6
    ) {
      existing.setCenter(circleCenter);
      measureCircleCenterMarkerRef.current?.setPosition(circleCenter);
    }
    if (Math.abs(curR - circleRadiusMeters) > 0.5) {
      existing.setRadius(circleRadiusMeters);
    }
    suppressCircleSyncRef.current = false;
  }, [map, measureMode, circleCenter, circleRadiusMeters, onUpdateCircle]);

  return null;
}

export function GoogleMapsAdapter(props: GoogleMapsAdapterProps) {
  return (
    <GoogleMap
      defaultCenter={{ lat: 10.5276, lng: 76.2144 }}
      defaultZoom={7}
      gestureHandling="greedy"
      disableDefaultUI={true}
      className="h-full w-full"
    >
      <GoogleMapInner {...props} />
    </GoogleMap>
  );
}
