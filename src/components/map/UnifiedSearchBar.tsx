"use client";

import React, { useEffect, useRef, useState } from "react";
import { useMapsLibrary } from "@vis.gl/react-google-maps";
import { MapPin, Search, X } from "lucide-react";
import { parseCoordinateInput } from "@/lib/coordinates";
import type { SelectedLocationMarker } from "./types";

interface SuggestionItem {
  id: string;
  primaryText: string;
  secondaryText: string;
  placePrediction?: google.maps.places.PlacePrediction;
  coords?: { lat: number; lng: number };
}

interface UnifiedSearchBarProps {
  onSelectLocation: (marker: SelectedLocationMarker) => void;
  onClearLocation: () => void;
  hasActiveMarker: boolean;
}

// Kerala bounding bias (allows results outside Kerala too; strictly bias, not restriction)
const KERALA_BIAS = {
  south: 8.15,
  west: 74.85,
  north: 12.85,
  east: 77.45,
};

export function UnifiedSearchBar({
  onSelectLocation,
  onClearLocation,
  hasActiveMarker,
}: UnifiedSearchBarProps) {
  const placesLib = useMapsLibrary("places");
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const tokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipNextFetchRef = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (placesLib && !tokenRef.current) {
      tokenRef.current = new placesLib.AutocompleteSessionToken();
    }
  }, [placesLib]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setErrorMsg(null);

    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }

    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    // Check locally if the user is typing coordinates (zero API calls)
    const coordCheck = parseCoordinateInput(trimmed);
    if (coordCheck.kind === "valid") {
      const formatted = `${coordCheck.coords.lat.toFixed(5)}, ${coordCheck.coords.lng.toFixed(5)}`;
      setSuggestions([
        {
          id: `coords-${formatted}`,
          primaryText: `Go to coordinates: ${formatted}`,
          secondaryText: "Direct Coordinate Navigation (WGS84)",
          coords: { lat: coordCheck.coords.lat, lng: coordCheck.coords.lng },
        },
      ]);
      setOpen(true);
      return;
    }
    if (coordCheck.kind === "invalid") {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    if (!placesLib || trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      try {
        setLoading(true);
        if (!tokenRef.current) {
          tokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const response = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          locationBias: KERALA_BIAS,
          sessionToken: tokenRef.current,
        });

        const mapped: SuggestionItem[] = (response.suggestions || [])
          .filter((s) => Boolean(s.placePrediction))
          .slice(0, 6)
          .map((s, idx) => {
            const pred = s.placePrediction!;
            return {
              id: pred.placeId || String(idx),
              primaryText: pred.mainText?.toString() || pred.text.toString(),
              secondaryText: pred.secondaryText?.toString() || "",
              placePrediction: pred,
            };
          });

        setSuggestions(mapped);
        setOpen(mapped.length > 0);
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 260);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, placesLib]);

  async function handleSelectPrediction(item: SuggestionItem) {
    if (item.coords) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      const formatted = `${item.coords.lat.toFixed(5)}, ${item.coords.lng.toFixed(5)}`;
      skipNextFetchRef.current = true;
      setQuery(formatted);
      setSuggestions([]);
      setOpen(false);
      setErrorMsg(null);
      onSelectLocation({
        lat: item.coords.lat,
        lng: item.coords.lng,
        label: formatted,
        sublabel: "Direct Coordinate Navigation (WGS84)",
        source: "coordinates",
      });
      return;
    }
    if (!item.placePrediction) return;

    try {
      setLoading(true);
      setErrorMsg(null);
      const place = item.placePrediction.toPlace();
      await place.fetchFields({
        fields: ["displayName", "formattedAddress", "location"],
      });

      const loc = place.location;
      if (!loc) {
        setErrorMsg("Selected place has no geographic coordinates.");
        return;
      }

      const lat = loc.lat();
      const lng = loc.lng();
      const label = place.displayName || item.primaryText;
      const sublabel = place.formattedAddress || item.secondaryText;

      if (debounceRef.current) clearTimeout(debounceRef.current);
      skipNextFetchRef.current = true;
      setQuery(label);
      setSuggestions([]);
      setOpen(false);
      // Reset session token after place selection
      if (placesLib) {
        tokenRef.current = new placesLib.AutocompleteSessionToken();
      }

      onSelectLocation({
        lat,
        lng,
        label,
        sublabel,
        source: "place",
      });
    } catch {
      setErrorMsg("Unable to fetch location details for this suggestion.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const coordCheck = parseCoordinateInput(query);
    if (coordCheck.kind === "invalid") {
      setErrorMsg(coordCheck.error);
      return;
    }

    if (coordCheck.kind === "valid") {
      setOpen(false);
      setSuggestions([]);
      onSelectLocation({
        lat: coordCheck.coords.lat,
        lng: coordCheck.coords.lng,
        label: `${coordCheck.coords.lat.toFixed(5)}, ${coordCheck.coords.lng.toFixed(5)}`,
        sublabel: "Direct Coordinate Navigation (WGS84)",
        source: "coordinates",
      });
      return;
    }

    // If user hits enter on a place query, pick the first autocomplete suggestion if available
    if (suggestions.length > 0) {
      await handleSelectPrediction(suggestions[0]);
    } else if (placesLib && query.trim().length >= 2) {
      setErrorMsg("Select a suggested location from the list or enter decimal coordinates (e.g. 10.8505, 76.2711).");
    }
  }

  function handleClear() {
    setQuery("");
    setSuggestions([]);
    setErrorMsg(null);
    setOpen(false);
    onClearLocation();
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        onSubmit={handleSubmit}
        className="relative flex h-11 items-center rounded-xl border border-white/15 bg-white/[0.06] backdrop-blur-md transition-all focus-within:border-[#60a5fa]/70 focus-within:bg-[#0d193d]/90 focus-within:shadow-[0_0_24px_rgba(59,130,246,0.2)]"
      >
        <Search className="pointer-events-none ml-3.5 h-4 w-4 shrink-0 text-[#93c5fd]/80" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder="Search town, village, address, or lat, lng (e.g. 10.8505, 76.2711)"
          aria-label="Search location or coordinates"
          className="h-full w-full bg-transparent px-3 text-sm text-white placeholder:text-white/45 focus:outline-none"
        />
        <div className="mr-1.5 flex shrink-0 items-center gap-1.5">
          {(query || hasActiveMarker) && (
            <button
              type="button"
              onClick={handleClear}
              title="Clear search marker"
              className="rounded-lg p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-8 items-center justify-center rounded-lg bg-white px-3.5 text-xs font-semibold text-[#060b19] shadow-[0_0_16px_rgba(255,255,255,0.18)] transition-colors hover:bg-[#dbeafe] disabled:opacity-60"
          >
            {loading ? "..." : "Go"}
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 rounded-xl border border-red-400/35 bg-[#2a0c14]/95 px-3.5 py-2.5 text-xs font-medium text-red-200 shadow-2xl backdrop-blur-xl">
          {errorMsg}
        </div>
      )}

      {open && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 top-full z-50 mt-2 max-h-72 divide-y divide-white/10 overflow-y-auto rounded-xl border border-white/15 bg-[#071029]/95 shadow-[0_24px_60px_rgba(3,7,18,0.75)] backdrop-blur-2xl">
          {suggestions.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleSelectPrediction(item)}
                className="flex w-full items-start gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white/[0.08]"
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#60a5fa]/30 bg-[#1b3688]/45 text-[#93c5fd]">
                  <MapPin className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{item.primaryText}</p>
                  {item.secondaryText && (
                    <p className="truncate text-xs text-white/55">{item.secondaryText}</p>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
