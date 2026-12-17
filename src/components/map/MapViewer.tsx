"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Layers,
  LocateFixed,
  MapPin,
  Maximize2,
  Minus,
  Plus,
  Ruler,
  Satellite,
  SlidersHorizontal,
  Upload,
  X,
} from "lucide-react";
import {
  computeGeodesicAreaSqMeters,
  computeGeodesicDistanceMeters,
  findDistrictByBbox,
  formatMeasureArea,
  formatMeasureDistance,
  isPointInsideBbox,
  matchKeralaDistrictByName,
} from "@/lib/coordinates";
import { convertKmlToGeoJson } from "@/services/kml-processor";
import { GoogleMapsAdapter } from "./GoogleMapsAdapter";
import { UnifiedSearchBar } from "./UnifiedSearchBar";
import type {
  BaseMapType,
  DistrictSummary,
  LoadedDistrictDataset,
  MapProviderHandle,
  SelectedLocationMarker,
  SelectedPolygonInfo,
  UserKmlOverlay,
  UserLocationState,
} from "./types";

const MAX_USER_KML_BYTES = 10 * 1024 * 1024; // 10 MB client-only limit

interface MapViewerProps {
  googleMapsApiKey: string;
  initialDistricts: DistrictSummary[];
  initialDistrictSlug?: string;
  previewVersionId?: string;
}

export function MapViewer({
  googleMapsApiKey,
  initialDistricts,
  initialDistrictSlug,
  previewVersionId,
}: MapViewerProps) {
  const mapRef = useRef<MapProviderHandle | null>(null);
  const userKmlInputRef = useRef<HTMLInputElement | null>(null);
  const skipDatasetFitRef = useRef(false);

  const [selectedSlug, setSelectedSlug] = useState<string>(
    initialDistrictSlug ||
      initialDistricts.find((d) => d.isPublished)?.slug ||
      initialDistricts[0]?.slug ||
      ""
  );
  const [dataset, setDataset] = useState<LoadedDistrictDataset | null>(null);
  const [loadingDataset, setLoadingDataset] = useState(false);
  const [datasetError, setDatasetError] = useState<string | null>(null);

  const [overlayVisible, setOverlayVisible] = useState(true);
  const [mapType, setMapType] = useState<BaseMapType>("roadmap");
  const [searchMarker, setSearchMarker] = useState<SelectedLocationMarker | null>(null);
  const [userLocation, setUserLocation] = useState<UserLocationState | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [selectedPolygon, setSelectedPolygon] = useState<SelectedPolygonInfo | null>(null);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [userKmlOverlay, setUserKmlOverlay] = useState<UserKmlOverlay | null>(null);
  const [userKmlError, setUserKmlError] = useState<string | null>(null);
  const [measureActive, setMeasureActive] = useState(false);
  const [measureMode, setMeasureMode] = useState<"distance" | "circle">("distance");
  const [measurePoints, setMeasurePoints] = useState<Array<{ lat: number; lng: number }>>([]);
  const [measureClosed, setMeasureClosed] = useState(false);
  const [circleCenter, setCircleCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [circleRadiusMeters, setCircleRadiusMeters] = useState<number>(500);
  const [circleUnit, setCircleUnit] = useState<"m" | "km">("m");

  const handleAddMeasurePoint = useCallback((pt: { lat: number; lng: number }) => {
    setMeasurePoints((prev) => [...prev, pt]);
    setMeasureClosed(false);
  }, []);

  const handleSetCircleCenter = useCallback((pt: { lat: number; lng: number }) => {
    setCircleCenter(pt);
  }, []);

  const handleUpdateCircle = useCallback(
    (center: { lat: number; lng: number }, radiusMeters: number) => {
      setCircleCenter(center);
      setCircleRadiusMeters(radiusMeters);
    },
    []
  );

  const handleSelectPolygon = useCallback((info: SelectedPolygonInfo | null) => {
    setSelectedPolygon(info);
    if (info && typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobilePanelOpen(true);
    }
  }, []);

  const loadDistrict = useCallback(
    async (slug: string, previewId?: string) => {
      if (!slug) return;
      setLoadingDataset(true);
      setDataset(null);
      setDatasetError(null);
      setSelectedPolygon(null);

      try {
        const query = previewId ? `?previewVersionId=${encodeURIComponent(previewId)}` : "";
        const res = await fetch(`/api/districts/${encodeURIComponent(slug)}/geojson${query}`);
        const data = await res.json();

        if (!res.ok) {
          setDataset(null);
          setDatasetError(data.error || "Unable to load district dataset.");
          return;
        }

        setDataset(data as LoadedDistrictDataset);
      } catch {
        setDataset(null);
        setDatasetError("Network error loading district GeoJSON.");
      } finally {
        setLoadingDataset(false);
      }
    },
    []
  );

  const effectivePreviewVersionId =
    previewVersionId && initialDistrictSlug && selectedSlug === initialDistrictSlug
      ? previewVersionId
      : undefined;

  useEffect(() => {
    if (selectedSlug) {
      loadDistrict(selectedSlug, effectivePreviewVersionId);
    }
  }, [selectedSlug, effectivePreviewVersionId, loadDistrict]);

  function handleDistrictChange(newSlug: string) {
    setSelectedSlug(newSlug);
    if (!previewVersionId && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("district", newSlug);
      window.history.replaceState({}, "", url.toString());
    }
  }

  function handleSelectLocation(marker: SelectedLocationMarker) {
    // Preserve selected district & hazard overlay; pan map to searched marker
    setSearchMarker(marker);
    mapRef.current?.panTo(marker.lat, marker.lng, 14);
  }

  async function handleUserKmlFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setUserKmlError(null);
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".kml")) {
      setUserKmlError("Only .kml files are allowed.");
      return;
    }

    if (file.size <= 0 || file.size > MAX_USER_KML_BYTES) {
      setUserKmlError("KML file must be 10 MB or smaller.");
      return;
    }

    try {
      const kmlText = await file.text();
      const { geojson, report } = convertKmlToGeoJson(kmlText);
      setUserKmlOverlay({
        filename: file.name,
        geojson,
        bbox: report.bbox,
        featureCount: report.featureCount,
        visible: true,
      });
      if (report.bbox) {
        mapRef.current?.fitBounds(report.bbox);
      }
    } catch (err) {
      setUserKmlError(
        err instanceof Error ? err.message : "Could not parse KML file. Ensure it is valid KML."
      );
    }
  }

  function handleResetExtent() {
    if (dataset?.metadata.bbox) {
      mapRef.current?.fitBounds(dataset.metadata.bbox);
    } else if (dataset) {
      mapRef.current?.panTo(
        dataset.district.centerLat,
        dataset.district.centerLng,
        dataset.district.defaultZoom
      );
    }
  }

  async function detectDistrictForCoordinates(
    lat: number,
    lng: number
  ): Promise<DistrictSummary | null> {
    if (typeof window !== "undefined" && window.google?.maps) {
      try {
        let GeocoderCtor = window.google.maps.Geocoder;
        if (!GeocoderCtor && typeof window.google.maps.importLibrary === "function") {
          const geocodingLib = (await window.google.maps.importLibrary(
            "geocoding"
          )) as google.maps.GeocodingLibrary;
          GeocoderCtor = geocodingLib.Geocoder;
        }
        if (GeocoderCtor) {
          const geocoder = new GeocoderCtor();
          const response = await geocoder.geocode({ location: { lat, lng } });
          const results = response.results || [];
          if (results.length > 0) {
            const admin1Components = results.flatMap((r) =>
              (r.address_components || []).filter((c) =>
                c.types.includes("administrative_area_level_1")
              )
            );
            const isKeralaState = admin1Components.some((c) => {
              const long = c.long_name.toLowerCase();
              const short = c.short_name.toLowerCase();
              return long === "kerala" || long === "keralam" || short === "kl";
            });
            if (admin1Components.length > 0 && !isKeralaState) {
              return null;
            }

            const priorityTypes = [
              "administrative_area_level_2",
              "administrative_area_level_3",
              "locality",
            ];
            for (const type of priorityTypes) {
              for (const res of results) {
                const comp = res.address_components?.find((c) => c.types.includes(type));
                if (comp) {
                  const matched =
                    matchKeralaDistrictByName(comp.long_name, initialDistricts) ||
                    matchKeralaDistrictByName(comp.short_name, initialDistricts);
                  if (matched) return matched;
                }
              }
            }

            for (const res of results) {
              if (!res.formatted_address) continue;
              for (const part of res.formatted_address.split(",")) {
                const matched = matchKeralaDistrictByName(part, initialDistricts);
                if (matched) return matched;
              }
            }
          }
        }
      } catch (err) {
        console.warn("[MyLocation] Geocoder fallback to bbox:", err);
      }
    }

    return findDistrictByBbox(lat, lng, initialDistricts);
  }

  function handleMyLocation() {
    setGeoStatus(null);
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setGeoStatus("Geolocation is not supported by your browser.");
      return;
    }

    if (window.location.protocol !== "https:" && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      setGeoStatus("My Location requires HTTPS in production environments.");
    }

    setGeoStatus("Requesting device location...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setUserLocation({
          lat: latitude,
          lng: longitude,
          accuracyMeters: Number.isFinite(accuracy) ? Math.round(accuracy) : null,
        });
        mapRef.current?.panTo(latitude, longitude, 15);

        const detectedDistrict = await detectDistrictForCoordinates(latitude, longitude);
        if (detectedDistrict && detectedDistrict.slug !== selectedSlug) {
          skipDatasetFitRef.current = true;
          handleDistrictChange(detectedDistrict.slug);
          setGeoStatus(
            accuracy && accuracy > 1000
              ? `Switched to ${detectedDistrict.name} district (low GPS accuracy ~${Math.round(accuracy)} m).`
              : `Detected ${detectedDistrict.name} district — hazard overlay updated.`
          );
          return;
        }

        if (accuracy && accuracy > 1000) {
          setGeoStatus(
            `Location acquired with low accuracy (~${Math.round(accuracy)} m).`
          );
        } else {
          setGeoStatus(null);
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGeoStatus("Location permission was denied. Enable browser location access to use My Location.");
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGeoStatus("Current location information is unavailable on this device.");
        } else if (err.code === err.TIMEOUT) {
          setGeoStatus("Location request timed out. Please try again.");
        } else {
          setGeoStatus("Unable to retrieve current location.");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  }

  const outsideSelectedDistrict =
    searchMarker && dataset?.metadata.bbox
      ? !isPointInsideBbox(searchMarker.lat, searchMarker.lng, dataset.metadata.bbox)
      : false;

  const currentDistrictSummary = initialDistricts.find((d) => d.slug === selectedSlug);
  const isAlappuzhaGreenZone = selectedSlug === "alappuzha" && !dataset && !loadingDataset;
  const measureDistanceMeters = computeGeodesicDistanceMeters(measurePoints, measureClosed);
  const measureAreaSqMeters = measureClosed ? computeGeodesicAreaSqMeters(measurePoints) : 0;
  const circleAreaSqMeters = Math.PI * circleRadiusMeters * circleRadiusMeters;
  const circleCircumferenceMeters = 2 * Math.PI * circleRadiusMeters;

  if (!googleMapsApiKey) {
    return (
      <div className="bg-orbit-hero flex min-h-screen flex-col text-white">
        <div className="m-auto max-w-lg rounded-2xl border border-[#4f74e3]/35 bg-[#0a1432]/90 p-6 text-sm shadow-2xl backdrop-blur-xl">
          <p className="font-semibold text-white">Google Maps API key not configured</p>
          <p className="mt-2 text-white/75">
            Set <code className="font-mono-gis text-[#93c5fd]">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in your environment configuration to render the interactive GIS map viewer.
          </p>
        </div>
      </div>
    );
  }

  return (
    <APIProvider apiKey={googleMapsApiKey} libraries={["places", "geocoding"]}>
      <div className="flex flex-col overflow-hidden rounded-2xl border border-[#4f74e3]/35 bg-[#070e22]/90 text-white shadow-[0_24px_80px_rgba(23,49,122,0.45)] lg:h-[calc(100dvh-7.75rem)] lg:min-h-[540px]">
        {/* Atmospheric Telemetry Control Strip */}
        <div className="relative z-30 flex flex-col gap-2.5 border-b border-white/10 bg-[#081230]/95 px-3 py-2.5 backdrop-blur-xl sm:px-4 lg:flex-row lg:items-center lg:gap-3">
          {/* Luminous High-Visibility District Selector */}
          <div className="flex items-center gap-2">
            <div className="flex h-11 flex-1 items-center gap-2.5 rounded-xl border border-[#60a5fa]/50 bg-[#0d1c47]/90 px-3 shadow-[0_0_24px_rgba(37,99,235,0.22)] transition-all focus-within:border-[#93c5fd] focus-within:ring-2 focus-within:ring-[#60a5fa]/30 lg:w-[275px] lg:flex-none">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#60a5fa]/40 bg-[#25439a] text-white">
                <MapPin className="h-4 w-4 text-[#dbeafe]" />
              </div>
              <div className="relative min-w-0 flex-1">
                <label
                  htmlFor="district-select"
                  className="block font-mono-gis text-[10px] font-medium uppercase leading-none tracking-[0.12em] text-[#93c5fd]"
                >
                  Selected District
                </label>
                <div className="relative mt-0.5 flex items-center">
                  <select
                    id="district-select"
                    value={selectedSlug}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-[15px] font-semibold leading-tight text-white focus:outline-none"
                  >
                    {initialDistricts.map((d) => (
                      <option key={d.slug} value={d.slug} className="bg-[#081230] text-white">
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-0 h-4 w-4 text-[#93c5fd]" />
                </div>
              </div>
              {effectivePreviewVersionId && (
                <span className="shrink-0 rounded-md border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 font-mono-gis text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                  Preview
                </span>
              )}
            </div>

            {/* Mobile Upload KML Trigger (swapped with Inspector) */}
            <button
              type="button"
              onClick={() => userKmlInputRef.current?.click()}
              title="Overlay your own .kml file (max 10 MB, browser-only)"
              className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold backdrop-blur-md transition-colors lg:hidden ${
                userKmlOverlay
                  ? "border-sky-400/50 bg-sky-500/20 text-sky-100"
                  : "border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]"
              }`}
            >
              <Upload className="h-4 w-4 text-[#93c5fd]" />
              <span>Upload</span>
            </button>
          </div>

          {/* Search Bar & Map Controls */}
          <div className="flex flex-1 items-center gap-2">
            <div className="min-w-0 flex-1">
              <UnifiedSearchBar
                onSelectLocation={handleSelectLocation}
                onClearLocation={() => setSearchMarker(null)}
                hasActiveMarker={Boolean(searchMarker)}
              />
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleMyLocation}
                title="Center map on your current GPS location"
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 text-xs font-medium text-white backdrop-blur-md transition-colors hover:border-[#60a5fa]/50 hover:bg-white/[0.12]"
              >
                <LocateFixed className="h-4 w-4 text-[#93c5fd]" />
                <span className="hidden sm:inline">My Location</span>
              </button>

              {/* Map / Satellite Segmented Switch */}
              <div
                role="group"
                aria-label="Base map type"
                className="hidden h-11 items-center rounded-xl border border-white/15 bg-white/[0.05] p-1 backdrop-blur-md sm:inline-flex"
              >
                <button
                  type="button"
                  onClick={() => setMapType("roadmap")}
                  className={`h-full rounded-lg px-3 text-xs font-semibold transition-all ${
                    mapType === "roadmap"
                      ? "bg-white text-[#060b19] shadow-sm"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  Map
                </button>
                <button
                  type="button"
                  onClick={() => setMapType("satellite")}
                  className={`inline-flex h-full items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-all ${
                    mapType === "satellite"
                      ? "bg-white text-[#060b19] shadow-sm"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  <Satellite className="h-3.5 w-3.5" />
                  <span>Satellite</span>
                </button>
              </div>

              <input
                ref={userKmlInputRef}
                type="file"
                accept=".kml,application/vnd.google-earth.kml+xml"
                onChange={handleUserKmlFileChange}
                className="hidden"
              />
              {/* Desktop Upload KML Button */}
              <button
                type="button"
                onClick={() => userKmlInputRef.current?.click()}
                title="Overlay your own .kml file (max 10 MB, browser-only)"
                className={`hidden h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium backdrop-blur-md transition-colors lg:inline-flex ${
                  userKmlOverlay
                    ? "border-sky-400/50 bg-sky-500/20 text-sky-100"
                    : "border-white/15 bg-white/[0.06] text-white hover:border-[#60a5fa]/50 hover:bg-white/[0.12]"
                }`}
              >
                <Upload className="h-4 w-4 text-[#93c5fd]" />
                <span className="hidden xl:inline">Upload KML</span>
              </button>

              <button
                type="button"
                onClick={() => setMeasureActive((m) => !m)}
                title="Measure distance and area on the map"
                className={`inline-flex h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold backdrop-blur-md transition-all ${
                  measureActive
                    ? "border-sky-400/60 bg-sky-500/25 text-sky-100 shadow-[0_0_20px_rgba(56,189,248,0.22)]"
                    : "border-white/15 bg-white/[0.06] text-white hover:border-[#60a5fa]/50 hover:bg-white/[0.12]"
                }`}
              >
                <Ruler className="h-4 w-4 text-[#93c5fd]" />
                <span className="hidden xl:inline">Measure</span>
              </button>

              <button
                type="button"
                onClick={() => setOverlayVisible((v) => !v)}
                className={`hidden h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold backdrop-blur-md transition-all md:inline-flex ${
                  overlayVisible
                    ? "border-[#60a5fa]/50 bg-[#1b3688]/65 text-white shadow-[0_0_20px_rgba(37,99,235,0.22)]"
                    : "border-white/15 bg-white/[0.05] text-white/65 hover:text-white"
                }`}
                title="Toggle hazard overlay"
              >
                {overlayVisible ? <Eye className="h-4 w-4 text-[#93c5fd]" /> : <EyeOff className="h-4 w-4" />}
                <span>Zones</span>
              </button>
            </div>
          </div>
        </div>

        {/* Contextual Status Bars */}
        {outsideSelectedDistrict && searchMarker && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 bg-[#291d05]/95 px-4 py-2 text-xs text-amber-200">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              Searched location (<strong className="text-white">{searchMarker.label}</strong>) is outside{" "}
              <strong className="text-white">{dataset?.district.name}</strong>. Active hazard overlay is preserved.
            </span>
            <button
              type="button"
              onClick={handleResetExtent}
              className="shrink-0 font-semibold text-amber-300 underline hover:text-white"
            >
              Return to district
            </button>
          </div>
        )}

        {userKmlError && (
          <div className="flex items-center justify-between border-b border-red-400/30 bg-[#2a0c14]/95 px-4 py-2 text-xs text-red-200">
            <span>{userKmlError}</span>
            <button
              type="button"
              onClick={() => setUserKmlError(null)}
              className="rounded p-0.5 text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {geoStatus && (
          <div className="flex items-center justify-between border-b border-[#60a5fa]/25 bg-[#0c1b44] px-4 py-2 text-xs text-[#bfdbfe]">
            <span>{geoStatus}</span>
            <button
              type="button"
              onClick={() => setGeoStatus(null)}
              className="rounded p-0.5 text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* 3. Main Workspace: Map Canvas + Atmospheric Midnight Inspector */}
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <div className="relative h-[62dvh] min-h-[400px] flex-1 bg-[#060b19] sm:h-[68dvh] lg:h-auto">
            <GoogleMapsAdapter
              dataset={dataset}
              selectedDistrict={currentDistrictSummary ?? null}
              previewVersionId={effectivePreviewVersionId}
              overlayVisible={overlayVisible}
              userKmlOverlay={userKmlOverlay}
              mapType={mapType}
              searchMarker={searchMarker}
              userLocation={userLocation}
              measureActive={measureActive}
              measureMode={measureMode}
              measurePoints={measurePoints}
              measureClosed={measureClosed}
              circleCenter={circleCenter}
              circleRadiusMeters={circleRadiusMeters}
              onAddMeasurePoint={handleAddMeasurePoint}
              onSetCircleCenter={handleSetCircleCenter}
              onUpdateCircle={handleUpdateCircle}
              onSelectPolygon={handleSelectPolygon}
              mapRef={mapRef}
              skipDatasetFitRef={skipDatasetFitRef}
            />

            {/* Floating Google-Maps-Style Measure Readout Pill */}
            {measureActive && (
              <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex justify-center">
                <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl border border-sky-400/40 bg-[#071029]/92 px-3.5 py-2 text-xs text-white shadow-[0_14px_40px_rgba(3,7,18,0.6)] backdrop-blur-xl">
                  {/* Mode Switcher: Distance vs Circle */}
                  <div className="flex items-center rounded-lg border border-white/15 bg-white/[0.06] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setMeasureMode("distance")}
                      className={`rounded-md px-2 py-0.5 font-medium transition-colors ${
                        measureMode === "distance"
                          ? "bg-sky-500/30 text-sky-100"
                          : "text-white/65 hover:text-white"
                      }`}
                    >
                      Distance
                    </button>
                    <button
                      type="button"
                      onClick={() => setMeasureMode("circle")}
                      className={`rounded-md px-2 py-0.5 font-medium transition-colors ${
                        measureMode === "circle"
                          ? "bg-sky-500/30 text-sky-100"
                          : "text-white/65 hover:text-white"
                      }`}
                    >
                      Circle
                    </button>
                  </div>

                  {measureMode === "distance" ? (
                    <>
                      <div className="flex items-center gap-2">
                        <Ruler className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                        {measurePoints.length === 0 ? (
                          <span className="text-white/80">Click or tap map points to measure</span>
                        ) : measurePoints.length === 1 ? (
                          <span className="text-white/80">Add next point to measure distance</span>
                        ) : (
                          <span className="font-mono-gis font-semibold text-white">
                            {formatMeasureDistance(measureDistanceMeters)}
                            {measureClosed && measurePoints.length >= 3 && (
                              <span className="ml-2 text-sky-300">
                                • Area: {formatMeasureArea(measureAreaSqMeters)}
                              </span>
                            )}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {measurePoints.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setMeasureClosed(false);
                              setMeasurePoints((prev) => prev.slice(0, -1));
                            }}
                            className="rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-medium text-white hover:bg-white/20"
                          >
                            Undo
                          </button>
                        )}
                        {measurePoints.length >= 3 && !measureClosed && (
                          <button
                            type="button"
                            onClick={() => setMeasureClosed(true)}
                            className="rounded-lg border border-sky-400/40 bg-sky-500/20 px-2 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/30"
                          >
                            Close Area
                          </button>
                        )}
                        {measurePoints.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setMeasurePoints([]);
                              setMeasureClosed(false);
                            }}
                            className="rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-medium text-white hover:bg-white/20"
                          >
                            Clear
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setMeasureActive(false);
                            setMeasurePoints([]);
                            setMeasureClosed(false);
                            setCircleCenter(null);
                          }}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#060b19] hover:bg-[#dbeafe]"
                        >
                          Done
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      {!circleCenter ? (
                        <span className="text-white/80">
                          Tap map to place circle center, then drag handle or enter radius
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="flex items-center gap-1.5 text-[11px] text-white/80">
                            <span>Radius:</span>
                            <input
                              type="number"
                              min={1}
                              step={circleUnit === "km" ? "0.1" : "10"}
                              value={
                                circleUnit === "km"
                                  ? Number((circleRadiusMeters / 1000).toFixed(2))
                                  : Math.round(circleRadiusMeters)
                              }
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (Number.isFinite(val) && val > 0) {
                                  setCircleRadiusMeters(
                                    circleUnit === "km" ? Math.round(val * 1000) : Math.round(val)
                                  );
                                }
                              }}
                              className="w-20 rounded-lg border border-white/20 bg-white/10 px-2 py-1 font-mono-gis text-xs text-white focus:border-sky-400 focus:outline-none"
                            />
                          </label>
                          <div className="flex rounded-lg border border-white/15 bg-white/[0.06] p-0.5 text-[10px]">
                            <button
                              type="button"
                              onClick={() => setCircleUnit("m")}
                              className={`rounded px-1.5 py-0.5 font-medium ${
                                circleUnit === "m" ? "bg-white text-[#060b19]" : "text-white/70"
                              }`}
                            >
                              m
                            </button>
                            <button
                              type="button"
                              onClick={() => setCircleUnit("km")}
                              className={`rounded px-1.5 py-0.5 font-medium ${
                                circleUnit === "km" ? "bg-white text-[#060b19]" : "text-white/70"
                              }`}
                            >
                              km
                            </button>
                          </div>
                          <span className="font-mono-gis text-[11px] text-sky-300">
                            Area: {formatMeasureArea(circleAreaSqMeters)}
                          </span>
                          <span className="hidden font-mono-gis text-[11px] text-white/65 sm:inline">
                            • Perim: {formatMeasureDistance(circleCircumferenceMeters)}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center gap-1.5">
                        {circleCenter && (
                          <button
                            type="button"
                            onClick={() => setCircleCenter(null)}
                            className="rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-medium text-white hover:bg-white/20"
                          >
                            Clear
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setMeasureActive(false);
                            setMeasurePoints([]);
                            setMeasureClosed(false);
                            setCircleCenter(null);
                          }}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#060b19] hover:bg-[#dbeafe]"
                        >
                          Done
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Floating Bottom-Left Frosted Controls */}
            <div className="absolute bottom-4 left-3 z-10 flex items-center gap-2 sm:left-4">
              <div className="flex items-center gap-1.5 sm:hidden">
                <button
                  type="button"
                  onClick={() => setMapType((m) => (m === "roadmap" ? "satellite" : "roadmap"))}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold shadow-lg backdrop-blur-xl ${
                    mapType === "satellite"
                      ? "border-white bg-white text-[#060b19]"
                      : "border-white/15 bg-[#070e22]/90 text-white"
                  }`}
                >
                  <Satellite className="h-3.5 w-3.5" />
                  <span>{mapType === "satellite" ? "Satellite" : "Map"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOverlayVisible((v) => !v)}
                  className={`inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold shadow-lg backdrop-blur-xl ${
                    overlayVisible
                      ? "border-[#60a5fa]/50 bg-[#1b3688]/85 text-white"
                      : "border-white/15 bg-[#070e22]/90 text-white/70"
                  }`}
                  aria-label="Toggle zones"
                >
                  {overlayVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
              </div>

              <button
                type="button"
                onClick={handleResetExtent}
                title="Reset map view to fit district boundaries"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 bg-[#070e22]/90 px-3.5 text-xs font-medium text-white shadow-[0_10px_30px_rgba(3,7,18,0.45)] backdrop-blur-xl transition-colors hover:border-[#60a5fa]/50 hover:bg-[#0d193d]"
              >
                <Maximize2 className="h-3.5 w-3.5 text-[#93c5fd]" />
                <span>Fit {currentDistrictSummary?.name || "District"}</span>
              </button>
            </div>

            {/* Floating Bottom-Right Frosted Zoom Controls */}
            <div className="absolute bottom-4 right-3 z-10 flex flex-col overflow-hidden rounded-xl border border-white/15 bg-[#070e22]/90 shadow-[0_10px_30px_rgba(3,7,18,0.45)] backdrop-blur-xl sm:right-4">
              <button
                type="button"
                onClick={() => mapRef.current?.zoomIn()}
                className="border-b border-white/10 p-2.5 text-white transition-colors hover:bg-white/10"
                aria-label="Zoom in"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => mapRef.current?.zoomOut()}
                className="p-2.5 text-white transition-colors hover:bg-white/10"
                aria-label="Zoom out"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>

            {/* Loading Veil */}
            {loadingDataset && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#050914]/55 backdrop-blur-xs">
                <div className="flex items-center gap-3 rounded-2xl border border-[#4f74e3]/40 bg-[#081230]/95 px-5 py-3.5 shadow-[0_20px_60px_rgba(3,7,18,0.65)]">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#60a5fa] border-t-transparent" />
                  <span className="text-sm font-medium text-white">
                    Loading {currentDistrictSummary?.name} hazard layer...
                  </span>
                </div>
              </div>
            )}

            {/* Unpublished / Missing Dataset Frosted Card */}
            {!loadingDataset && datasetError && (
              <div className="pointer-events-none absolute inset-x-4 top-4 z-20 flex justify-start">
                {isAlappuzhaGreenZone ? (
                  <div className="pointer-events-auto max-w-md rounded-2xl border border-emerald-400/40 bg-[#05231a]/92 p-4 shadow-[0_24px_60px_rgba(3,7,18,0.65)] backdrop-blur-xl">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/20 text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-white">
                            Alappuzha — All Green Zone
                          </p>
                          <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 font-mono-gis text-[10px] font-medium uppercase tracking-wider text-emerald-300">
                            Low Hazard
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-emerald-100/80">
                          Alappuzha district does not have a landslide hazard map overlay. The entire district falls within the Green Zone, and you can continue using location search, coordinates, and My Location freely.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="pointer-events-auto max-w-md rounded-2xl border border-[#4f74e3]/35 bg-[#081230]/92 p-4 shadow-[0_24px_60px_rgba(3,7,18,0.65)] backdrop-blur-xl">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#60a5fa]/30 bg-[#1b3688]/50 text-[#93c5fd]">
                        <Layers className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {currentDistrictSummary?.name || "District"} Map Notice
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-white/70">{datasetError}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Mobile Backdrop */}
          {mobilePanelOpen && (
            <div
              className="fixed inset-0 z-40 bg-[#030611]/70 backdrop-blur-xs lg:hidden"
              onClick={() => setMobilePanelOpen(false)}
            />
          )}

          {/* Right Cartographic Telemetry & Inspector Panel — Matches Homepage Hero Card */}
          <aside
            className={`${
              mobilePanelOpen
                ? "fixed inset-x-0 bottom-0 z-50 flex max-h-[78dvh] rounded-t-2xl shadow-2xl"
                : "hidden"
            } w-full shrink-0 flex-col overflow-y-auto border-t border-white/15 bg-gradient-to-b from-[#0b1636] via-[#070e22] to-[#050914] text-white lg:static lg:flex lg:w-80 xl:w-[344px] lg:max-h-none lg:rounded-none lg:border-t-0 lg:border-l lg:border-white/10 lg:shadow-none`}
          >
            {/* Mobile Sheet Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#0a1432]/95 px-4 py-3 backdrop-blur-xl lg:hidden">
              <span className="font-mono-gis text-[11px] uppercase tracking-[0.14em] text-[#93c5fd]">
                Zone Inspector &amp; Legend
              </span>
              <button
                type="button"
                onClick={() => setMobilePanelOpen(false)}
                className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Active District Telemetry Header */}
            <div className="border-b border-white/10 px-4 py-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono-gis text-[10px] uppercase tracking-[0.16em] text-[#93c5fd]">
                    Active District
                  </p>
                  <h2 className="mt-1 text-lg font-medium tracking-[-0.02em] text-white">
                    {currentDistrictSummary?.name || "Select District"}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5">
                  {isAlappuzhaGreenZone && (
                    <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 font-mono-gis text-[10px] font-medium uppercase tracking-wider text-emerald-300">
                      Green Zone
                    </span>
                  )}
                  {currentDistrictSummary?.code && (
                    <span className="rounded-full border border-[#4f74e3]/35 bg-[#1b3688]/40 px-2.5 py-0.5 font-mono-gis text-[11px] font-medium text-[#93c5fd]">
                      {currentDistrictSummary.code}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Selected Location / GPS / User KML Cards */}
            {(searchMarker || userLocation || userKmlOverlay) && (
              <div className="space-y-2.5 border-b border-white/10 p-4">
                {userKmlOverlay && (
                  <div className="rounded-xl border border-sky-400/35 bg-sky-500/15 p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono-gis text-[10px] uppercase tracking-wider text-sky-300">
                        Your KML Overlay (Local)
                      </span>
                      <button
                        type="button"
                        onClick={() => setUserKmlOverlay(null)}
                        className="text-white/60 hover:text-white"
                      >
                        Remove
                      </button>
                    </div>
                    <p className="mt-1 truncate font-medium text-white">{userKmlOverlay.filename}</p>
                    <p className="mt-0.5 text-white/65">
                      {userKmlOverlay.featureCount} feature(s) • Browser-only
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {userKmlOverlay.bbox && (
                        <button
                          type="button"
                          onClick={() => mapRef.current?.fitBounds(userKmlOverlay.bbox!)}
                          className="rounded-md border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-medium text-white hover:bg-white/20"
                        >
                          Fit View
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setUserKmlOverlay((prev) =>
                            prev ? { ...prev, visible: !prev.visible } : null
                          )
                        }
                        className="rounded-md border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-medium text-white hover:bg-white/20"
                      >
                        {userKmlOverlay.visible ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>
                )}
                {searchMarker && (
                  <div className="rounded-xl border border-white/12 bg-white/[0.04] p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono-gis text-[10px] uppercase tracking-wider text-[#93c5fd]">
                        {searchMarker.source === "coordinates" ? "Coordinate Pin" : "Searched Location"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSearchMarker(null)}
                        className="text-white/55 hover:text-white"
                      >
                        Clear
                      </button>
                    </div>
                    <p className="mt-1 font-medium text-white">{searchMarker.label}</p>
                    {searchMarker.sublabel && (
                      <p className="mt-0.5 text-white/55">{searchMarker.sublabel}</p>
                    )}
                    <p className="mt-1.5 font-mono-gis text-[11px] text-[#93c5fd]/85">
                      {searchMarker.lat.toFixed(6)}, {searchMarker.lng.toFixed(6)}
                    </p>
                  </div>
                )}

                {userLocation && (
                  <div className="rounded-xl border border-[#60a5fa]/35 bg-[#1b3688]/30 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-gis text-[10px] uppercase tracking-wider text-[#93c5fd]">
                        My Location
                      </span>
                      <button
                        type="button"
                        onClick={() => setUserLocation(null)}
                        className="text-white/75 underline hover:text-white"
                      >
                        Clear
                      </button>
                    </div>
                    <p className="mt-1 font-mono-gis text-white">
                      {userLocation.lat.toFixed(6)}, {userLocation.lng.toFixed(6)}
                    </p>
                    {userLocation.accuracyMeters !== null && (
                      <p className="mt-0.5 text-[#bfdbfe]">Accuracy: ±{userLocation.accuracyMeters} m</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Polygon Inspector */}
            <div className="border-b border-white/10 p-4">
              <p className="font-mono-gis text-[10px] uppercase tracking-[0.16em] text-[#93c5fd]">
                Polygon Inspector
              </p>
              {selectedPolygon ? (
                <div className="mt-3 space-y-3 text-xs">
                  <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.06] p-3">
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-white/30"
                      style={{
                        backgroundColor:
                          typeof selectedPolygon.properties._kml_fill_color === "string"
                            ? selectedPolygon.properties._kml_fill_color
                            : selectedPolygon.classification?.fillColor || "#64748b",
                      }}
                    />
                    <span className="text-sm font-semibold text-white">
                      {String(
                        selectedPolygon.properties.Susceptibi ||
                          selectedPolygon.properties.name ||
                          selectedPolygon.classification?.label ||
                          "Unclassified"
                      )}
                    </span>
                  </div>

                  <dl className="divide-y divide-white/10 rounded-xl border border-white/10 bg-white/[0.03] px-3">
                    <div className="flex justify-between gap-2 py-2">
                      <dt className="text-white/55">District</dt>
                      <dd className="font-medium text-white">{dataset?.district.name}</dd>
                    </div>
                    {Object.entries(selectedPolygon.properties).map(([key, value]) => {
                      if (
                        key.startsWith("_kml_") ||
                        key === "styleUrl" ||
                        value === null ||
                        value === undefined ||
                        value === ""
                      ) {
                        return null;
                      }
                      return (
                        <div key={key} className="flex justify-between gap-3 py-2">
                          <dt className="shrink-0 text-white/55">{key}</dt>
                          <dd className="break-words text-right font-mono-gis text-white/95">
                            {String(value)}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              ) : (
                <div className="mt-3 rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-3.5 text-xs leading-relaxed text-white/60">
                  Click or tap any colored hazard zone on the map to inspect its classification and attributes.
                </div>
              )}
            </div>

            {/* Susceptibility Legend — Mirrors Homepage Hero Card Pills */}
            <div className="border-b border-white/10 p-4">
              <div className="flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-[#93c5fd]" />
                <p className="font-mono-gis text-[10px] uppercase tracking-[0.16em] text-[#93c5fd]">
                  Susceptibility Legend
                </p>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2 text-xs">
                {(() => {
                  if (isAlappuzhaGreenZone) {
                    return (
                      <li className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#40b050]" />
                        <span className="text-[11px] font-medium text-emerald-200">
                          Green Zone (Entire District)
                        </span>
                      </li>
                    );
                  }
                  if (dataset?.legendItems && dataset.legendItems.length > 0) {
                    return dataset.legendItems.map((item) => (
                      <li
                        key={item.label}
                        className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-[11px] font-medium text-white/90">{item.label}</span>
                      </li>
                    ));
                  }
                  const kmlLegendMap = new Map<string, { label: string; color: string; opacity: number }>();
                  for (const f of dataset?.geojson.features || []) {
                    const color = typeof f.properties._kml_fill_color === "string" ? f.properties._kml_fill_color : null;
                    if (!color) continue;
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
                    return Array.from(kmlLegendMap.values()).map((item) => (
                      <li
                        key={item.label}
                        className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-[11px] font-medium text-white/90">{item.label}</span>
                      </li>
                    ));
                  }
                  return (dataset?.styling.classifications || []).map((cls) => (
                    <li
                      key={cls.id}
                      className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cls.fillColor }}
                      />
                      <span className="text-[11px] font-medium text-white/90">{cls.label}</span>
                    </li>
                  ));
                })()}
              </ul>
            </div>

            {/* Dataset Telemetry Metadata */}
            <div className="p-4 text-xs">
              <p className="font-mono-gis text-[10px] uppercase tracking-[0.16em] text-[#93c5fd]">
                Dataset Telemetry
              </p>
              {dataset ? (
                <dl className="mt-3 space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                  <div>
                    <dt className="text-white/50">Layer</dt>
                    <dd className="mt-0.5 font-medium text-white">{dataset.metadata.datasetTitle}</dd>
                  </div>
                  <div className="flex justify-between border-t border-white/10 pt-2">
                    <dt className="text-white/50">Version</dt>
                    <dd className="font-mono-gis font-medium text-[#93c5fd]">
                      v{dataset.metadata.versionNumber}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-white/50">Polygons</dt>
                    <dd className="font-mono-gis font-medium text-white">
                      {dataset.metadata.featureCount.toLocaleString("en-IN")}
                    </dd>
                  </div>
                  {dataset.metadata.publicationDate && (
                    <div className="flex justify-between">
                      <dt className="text-white/50">Published</dt>
                      <dd className="font-mono-gis text-white/90">
                        {new Date(dataset.metadata.publicationDate).toLocaleDateString("en-IN")}
                      </dd>
                    </div>
                  )}
                  {dataset.metadata.sourceAttribution && (
                    <div className="border-t border-white/10 pt-2">
                      <dt className="text-white/50">Source</dt>
                      <dd className="mt-0.5 text-white/75">{dataset.metadata.sourceAttribution}</dd>
                    </div>
                  )}
                </dl>
              ) : isAlappuzhaGreenZone ? (
                <dl className="mt-3 space-y-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3.5">
                  <div className="flex justify-between gap-2">
                    <dt className="text-emerald-200/75">Zone Status</dt>
                    <dd className="font-semibold text-emerald-300">All Green Zone</dd>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-emerald-400/15 pt-2">
                    <dt className="text-emerald-200/75">Hazard Overlay</dt>
                    <dd className="font-mono-gis text-emerald-100">None (Low Hazard)</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-2.5 text-white/50">No active dataset loaded for this district.</p>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile Compact Legend Below Map Card + Inspector Button */}
      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-2xl border border-[#4f74e3]/30 bg-[#070e22]/90 px-3.5 py-2.5 shadow-[0_12px_36px_rgba(3,7,18,0.45)] backdrop-blur-xl lg:hidden">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-mono-gis text-[10px] uppercase tracking-[0.16em] text-[#93c5fd]">
            Hazard Legend
          </span>
          {isAlappuzhaGreenZone ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#40b050]" />
              Green Zone
            </span>
          ) : (
            <ul className="flex flex-wrap items-center gap-1.5">
              {(dataset?.legendItems && dataset.legendItems.length > 0
                ? dataset.legendItems
                : [
                    { label: "High", color: "#ef4444" },
                    { label: "Moderate", color: "#f59e0b" },
                    { label: "Low", color: "#22c55e" },
                  ]
              ).map((item) => (
                <li
                  key={item.label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1"
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-[11px] font-medium text-white/90">{item.label}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobilePanelOpen((o) => !o)}
          className="relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.08] px-3 text-xs font-semibold text-white transition-colors hover:bg-white/[0.15]"
          title="Zone inspector & legend"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#93c5fd]" />
          <span>Inspector</span>
          {selectedPolygon && (
            <span className="h-2 w-2 rounded-full bg-[#60a5fa] shadow-[0_0_8px_#60a5fa]" />
          )}
        </button>
      </div>
    </APIProvider>
  );
}
