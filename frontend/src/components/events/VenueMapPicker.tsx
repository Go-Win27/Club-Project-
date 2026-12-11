"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { geoApi } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { Button, Field, FieldMark, Input, SearchInput } from "@/components/ui";
import { IconExternal, IconPin } from "@/components/icons";
import { cn } from "@/lib/cn";
import {
  formatCoord,
  googleMapsOpenUrl,
  looksLikeMapsUrl,
  parseMapsLocation,
  type GeoPlace,
} from "@/lib/geo";

const VenueLeafletMap = dynamic(
  () => import("@/components/events/VenueLeafletMap").then((mod) => mod.VenueLeafletMap),
  {
    ssr: false,
    loading: () => <div className="h-full w-full bg-canvas" />,
  },
);

const RADIUS_PRESETS = [50, 150, 300, 500, 1000];

type Props = {
  venue: string;
  lat: string;
  lng: string;
  radius: string;
  onChange: (patch: { venue?: string; venue_lat?: string; venue_lng?: string; geofence_radius_m?: string }) => void;
};

export function VenueMapPicker({ venue, lat, lng, radius, onChange }: Props) {
  const { token } = useAuthStore();
  const listId = useId();
  const [paste, setPaste] = useState("");
  const [suggestions, setSuggestions] = useState<GeoPlace[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const skipSearch = useRef(false);
  const lastUrl = useRef("");

  const hasPin = Boolean(lat && lng);
  const mapsUrl = googleMapsOpenUrl(lat, lng, venue);
  const showList = open && (suggestions.length > 0 || searching);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    if (skipSearch.current) {
      skipSearch.current = false;
      return;
    }
    const q = venue.trim();
    if (q.length < 3 || looksLikeMapsUrl(q) || !token) {
      setSuggestions([]);
      return;
    }

    const handle = window.setTimeout(() => {
      setSearching(true);
      geoApi
        .search(token, q)
        .then((res) => {
          setSuggestions(res.data ?? []);
          setActive(0);
          setOpen(true);
        })
        .catch(() => setSuggestions([]))
        .finally(() => setSearching(false));
    }, 450);

    return () => window.clearTimeout(handle);
  }, [venue, token]);

  function applyPoint(nextLat: number | string, nextLng: number | string, nextVenue?: string) {
    skipSearch.current = true;
    setOpen(false);
    setSuggestions([]);
    setHint(null);
    onChange({
      venue: nextVenue ?? venue,
      venue_lat: String(nextLat),
      venue_lng: String(nextLng),
      geofence_radius_m: radius || "150",
    });
  }

  async function resolvePaste(value: string) {
    const text = value.trim();
    if (!text) return;
    const parsed = parseMapsLocation(text);
    if (parsed) {
      applyPoint(parsed.lat, parsed.lng, parsed.label || venue || "Pinned location");
      setPaste("");
      return;
    }
    if (!token || !looksLikeMapsUrl(text)) {
      setHint("Paste a full Google Maps link, or coordinates like 12.9716, 77.5946.");
      return;
    }
    if (lastUrl.current === text) return;
    lastUrl.current = text;
    setResolving(true);
    setHint(null);
    try {
      const res = await geoApi.fromUrl(token, text);
      applyPoint(res.data.lat, res.data.lng, res.data.label || venue || "Pinned location");
      setPaste("");
    } catch {
      lastUrl.current = "";
      setHint("Could not read that link. Open it in Google Maps, then copy the full URL from the address bar.");
    } finally {
      setResolving(false);
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setHint("Location is not available in this browser.");
      return;
    }
    setLocating(true);
    setHint(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        applyPoint(pos.coords.latitude, pos.coords.longitude, venue || "Current location");
        setLocating(false);
      },
      () => {
        setLocating(false);
        setHint("Could not read your location. Allow location access, or paste a Maps link instead.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function onMapMove(nextLat: number, nextLng: number) {
    skipSearch.current = true;
    onChange({
      venue_lat: String(Number(nextLat.toFixed(7))),
      venue_lng: String(Number(nextLng.toFixed(7))),
      geofence_radius_m: radius || "150",
      ...(venue.trim() ? {} : { venue: "Dropped pin" }),
    });
  }

  function pickSuggestion(item: GeoPlace) {
    applyPoint(item.lat, item.lng, item.label.split(",")[0] || item.label);
  }

  function onVenueKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!showList || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = suggestions[active];
      if (item) pickSuggestion(item);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,1.1fr)]">
      <div className="grid gap-3 content-start">
        <div ref={wrapRef}>
          <span className="field-label">
            <span className="inline-flex flex-wrap items-center gap-1.5">
              Venue
              <FieldMark required />
            </span>
          </span>
          <div className="relative">
            <SearchInput
              value={venue}
              placeholder="Main auditorium, Cubbon Park…"
              autoComplete="off"
              name="event-venue"
              role="combobox"
              aria-expanded={showList}
              aria-controls={listId}
              aria-autocomplete="list"
              onChange={(e) => {
                const value = e.target.value;
                onChange({ venue: value });
                setOpen(true);
                const parsed = parseMapsLocation(value);
                if (parsed) {
                  applyPoint(parsed.lat, parsed.lng, parsed.label || "Pinned location");
                }
              }}
              onFocus={() => suggestions.length && setOpen(true)}
              onKeyDown={onVenueKeyDown}
              onPaste={(e) => {
                const text = e.clipboardData.getData("text");
                if (looksLikeMapsUrl(text) && !parseMapsLocation(text)) {
                  e.preventDefault();
                  void resolvePaste(text);
                }
              }}
            />
            {showList ? (
              <div
                id={listId}
                role="listbox"
                className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-line bg-white shadow-[var(--shadow-md)]"
              >
                {searching ? <p className="px-3 py-2.5 text-[13px] text-muted">Searching places…</p> : null}
                {suggestions.map((item, index) => (
                  <button
                    key={`${item.lat},${item.lng},${item.label}`}
                    type="button"
                    role="option"
                    aria-selected={index === active}
                    className={cn(
                      "flex w-full items-start gap-2 px-3 py-2.5 text-left",
                      index === active ? "bg-primary-soft" : "hover:bg-primary-soft/60",
                    )}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => pickSuggestion(item)}
                  >
                    <IconPin size={15} className="mt-0.5 shrink-0 text-primary" />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-ink">{item.label.split(",")[0]}</span>
                      <span className="block truncate text-[11px] text-muted">{item.label}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
            Search a place, building, or campus. Pick a suggestion to drop the pin.
          </p>
        </div>

        <Field label="Google Maps link" required={false} hint="Share link, place URL, or 12.9716, 77.5946">
          <Input
            value={paste}
            placeholder="https://maps.app.goo.gl/… or https://maps.google.com/…"
            onChange={(e) => {
              setPaste(e.target.value);
              setHint(null);
              const parsed = parseMapsLocation(e.target.value);
              if (parsed) {
                applyPoint(parsed.lat, parsed.lng, parsed.label || venue || "Pinned location");
                setPaste("");
              }
            }}
            onBlur={() => {
              if (paste.trim()) void resolvePaste(paste);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && paste.trim()) {
                e.preventDefault();
                void resolvePaste(paste);
              }
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              if (text) window.setTimeout(() => void resolvePaste(text), 0);
            }}
          />
        </Field>
        {hint ? <p className="text-[12px] font-medium text-warning">{hint}</p> : null}
        {resolving ? <p className="text-[12px] text-muted">Reading Maps link…</p> : null}

        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="secondary" onClick={useMyLocation} disabled={locating}>
            <IconPin size={13} />
            {locating ? "Locating…" : "Use my location"}
          </Button>
          {hasPin ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                skipSearch.current = true;
                onChange({ venue_lat: "", venue_lng: "" });
              }}
            >
              Clear pin
            </Button>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Latitude" required={false}>
            <Input
              inputMode="decimal"
              value={lat}
              placeholder="12.9716"
              onChange={(e) => onChange({ venue_lat: e.target.value })}
            />
          </Field>
          <Field label="Longitude" required={false}>
            <Input
              inputMode="decimal"
              value={lng}
              placeholder="77.5946"
              onChange={(e) => onChange({ venue_lng: e.target.value })}
            />
          </Field>
        </div>
        <div>
          <span className="field-label">
            <span className="inline-flex flex-wrap items-center gap-1.5">
              Geofence
              <FieldMark required={false} />
            </span>
          </span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {RADIUS_PRESETS.map((meters) => {
              const selected = Number(radius) === meters;
              return (
                <button
                  key={meters}
                  type="button"
                  onClick={() => onChange({ geofence_radius_m: String(meters) })}
                  className={cn(
                    "h-8 rounded-lg border px-2.5 text-[12px] font-bold transition",
                    selected
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-line bg-white text-ink hover:border-primary/40",
                  )}
                >
                  {meters >= 1000 ? `${meters / 1000} km` : `${meters} m`}
                </button>
              );
            })}
          </div>
          <Input
            className="mt-2"
            type="number"
            min={20}
            max={5000}
            value={radius}
            placeholder="150"
            onChange={(e) => onChange({ geofence_radius_m: e.target.value })}
          />
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
            How close people must be for geo check-in (20–5000 m)
          </p>
        </div>
      </div>

      <div className="min-w-0">
        <div className="venue-map relative h-64 overflow-hidden rounded-2xl border border-line bg-canvas lg:h-[26rem]">
          <VenueLeafletMap lat={lat} lng={lng} radius={radius} onMove={onMapMove} />
          <p className="pointer-events-none absolute inset-x-0 top-3 z-[500] flex justify-center px-3">
            <span className="rounded-full bg-white/95 px-3 py-1.5 text-[12px] font-semibold text-ink shadow-[var(--shadow-sm)]">
              {hasPin ? "Drag the red pin to mark the exact spot" : "Click the map to drop a pin, then drag it"}
            </span>
          </p>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] text-muted">
            {hasPin
              ? `${formatCoord(lat)}, ${formatCoord(lng)}${radius ? ` · ${radius} m geofence` : ""}`
              : "No pin yet — click the map or search a place"}
          </p>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline"
          >
            Open in Google Maps
            <IconExternal size={12} />
          </a>
        </div>
      </div>
    </div>
  );
}
