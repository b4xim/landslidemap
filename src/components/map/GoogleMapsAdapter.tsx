"use client";

import React, { useEffect, useImperativeHandle, useRef } from "react";
import { Map as GoogleMap, useMap } from "@vis.gl/react-google-maps";
import { resolveFeatureClassification } from "@/services/hazard-style";
import type {
  BaseMapType,
  LoadedDistrictDataset,
  MapProviderHandle,
  SelectedLocationMarker,
  SelectedPolygonInfo,
  UserLocationState,
} from "./types";

interface GoogleMapsAdapterProps {
  dataset: LoadedDistrictDataset | null;
  selectedDistrict?: { centerLat: number; centerLng: number; defaultZoom: number } | null;
  previewVersionId?: string;
  overlayVisible: boolean;
  mapType: BaseMapType;
  searchMarker: SelectedLocationMarker | null;
  userLocation: UserLocationState | null;
  onSelectPolygon: (info: SelectedPolygonInfo | null) => void;
  mapRef: React.RefObject<MapProviderHandle | null>;
}

interface CompactTileFeature {
  t: number;
  g: number[][][] | number[][] | number[];
  fc: string;
  fo: number;
  sc: string;
  sw: number;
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
  mapType,
  searchMarker,
  userLocation,
  onSelectPolygon,
  mapRef,
}: GoogleMapsAdapterProps) {
  const map = useMap();
  const dataLayerRef = useRef<google.maps.Data | null>(null);
  const tileOverlayRef = useRef<google.maps.MapType | null>(null);
  const tileAbortRef = useRef<WeakMap<Element, AbortController>>(new WeakMap());
  const overlayVisibleRef = useRef(overlayVisible);
  overlayVisibleRef.current = overlayVisible;
  const searchMarkerRef = useRef<google.maps.Marker | null>(null);
  const userMarkerRef = useRef<google.maps.Marker | null>(null);
  const accuracyCircleRef = useRef<google.maps.Circle | null>(null);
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
      const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
      const tilePx = 256;
      const canvasPx = tilePx * dpr;
      const scale = canvasPx / 4096;
      const slug = dataset.district.slug;
      const bbox = dataset.metadata.bbox;
      const query = previewVersionId ? `?previewVersionId=${encodeURIComponent(previewVersionId)}` : "";

      const customTileLayer: google.maps.MapType = {
        tileSize: new google.maps.Size(tilePx, tilePx),
        maxZoom: 20,
        minZoom: 0,
        name: "Landslide Hazard Zones",
        alt: "Landslide Hazard Zones",
        projection: null,
        radius: 6378137,
        getTile(coord, zoom, ownerDocument) {
          const doc = ownerDocument || document;
          if (!coord || zoom < 0) {
            return doc.createElement("div");
          }
          const maxCoord = 1 << zoom;
          if (coord.y < 0 || coord.y >= maxCoord) {
            return doc.createElement("div");
          }
          const normX = ((coord.x % maxCoord) + maxCoord) % maxCoord;

          if (bbox && !bboxesOverlap(tileToBbox(normX, coord.y, zoom), bbox)) {
            return doc.createElement("div");
          }

          const canvas = doc.createElement("canvas");
          canvas.width = canvasPx;
          canvas.height = canvasPx;
          canvas.style.width = `${tilePx}px`;
          canvas.style.height = `${tilePx}px`;

          const controller = new AbortController();
          tileAbortRef.current.set(canvas, controller);

          fetch(`/api/districts/${encodeURIComponent(slug)}/tiles/${zoom}/${normX}/${coord.y}${query}`, {
            signal: controller.signal,
          })
            .then((res) => (res.ok ? res.json() : null))
            .then((payload: { features?: CompactTileFeature[] } | null) => {
              if (!payload?.features?.length || controller.signal.aborted) return;
              const ctx = canvas.getContext("2d");
              if (!ctx) return;

              ctx.save();
              ctx.scale(scale, scale);

              for (const feat of payload.features) {
                if (feat.t !== 3) continue;
                const rings = feat.g as number[][][];
                if (!rings || rings.length === 0) continue;

                ctx.beginPath();
                for (let r = 0; r < rings.length; r++) {
                  const ring = rings[r];
                  if (ring.length < 3) continue;
                  ctx.moveTo(ring[0][0], ring[0][1]);
                  for (let p = 1; p < ring.length; p++) {
                    ctx.lineTo(ring[p][0], ring[p][1]);
                  }
                  ctx.closePath();
                }

                ctx.globalAlpha = feat.fo;
                ctx.fillStyle = feat.fc;
                ctx.fill("evenodd");

                if (feat.sw > 0) {
                  ctx.globalAlpha = Math.min(1, feat.fo + 0.25);
                  ctx.strokeStyle = feat.sc;
                  ctx.lineWidth = (feat.sw * 16) / Math.max(1, dpr);
                  ctx.stroke();
                }
              }

              ctx.restore();
            })
            .catch(() => {
              // Ignore aborted tile fetches
            });

          return canvas;
        },
        releaseTile(tile) {
          if (!tile) return;
          const controller = tileAbortRef.current.get(tile);
          if (controller) {
            controller.abort();
            tileAbortRef.current.delete(tile);
          }
        },
      };

      tileOverlayRef.current = customTileLayer;
      if (overlayVisibleRef.current) {
        map.overlayMapTypes.push(customTileLayer);
      }

      mapClickListenerRef.current = map.addListener(
        "click",
        async (event: google.maps.MapMouseEvent) => {
          if (!event.latLng || !overlayVisibleRef.current) return;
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
          return {
            fillColor: kmlFill,
            fillOpacity: kmlOpacity ?? 0.55,
            strokeColor: kmlStroke ?? kmlFill,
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

    if (dataset.metadata.bbox) {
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
  }, [map, dataset, selectedDistrict, previewVersionId, onSelectPolygon]);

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
        path: google.maps.SymbolPath.BACKWARD_CLOSED_ARROW,
        scale: 6,
        fillColor: "#0f172a",
        fillOpacity: 1,
        strokeColor: "#ffffff",
        strokeWeight: 2,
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
        scale: 7,
        fillColor: "#0284c7",
        fillOpacity: 1,
        strokeColor: "#ffffff",
        strokeWeight: 2.5,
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
