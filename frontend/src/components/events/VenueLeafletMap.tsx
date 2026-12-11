"use client";

import { useEffect, useMemo } from "react";
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const DEFAULT_CENTER: [number, number] = [20.5937, 78.9629];
const PIN_HTML = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44" aria-hidden="true">
  <path fill="#EA4335" stroke="#fff" stroke-width="2" d="M18 2.5C10.5 2.5 4.5 8.6 4.5 16.3 4.5 26.8 18 41.5 18 41.5S31.5 26.8 31.5 16.3C31.5 8.6 25.5 2.5 18 2.5Z"/>
  <circle cx="18" cy="16.2" r="5.2" fill="#fff"/>
</svg>`;

const pinIcon = L.divIcon({
  className: "venue-map-pin",
  html: PIN_HTML,
  iconSize: [36, 44],
  iconAnchor: [18, 42],
  popupAnchor: [0, -36],
});

type Props = {
  lat: string;
  lng: string;
  radius: string;
  onMove: (lat: number, lng: number) => void;
};

function parsePoint(lat: string, lng: string): [number, number] | null {
  const nextLat = Number(lat);
  const nextLng = Number(lng);
  if (!lat.trim() || !lng.trim()) return null;
  if (!Number.isFinite(nextLat) || !Number.isFinite(nextLng)) return null;
  if (nextLat < -90 || nextLat > 90 || nextLng < -180 || nextLng > 180) return null;
  return [nextLat, nextLng];
}

function MapSync({ point, hasPin }: { point: [number, number]; hasPin: boolean }) {
  const map = useMap();
  const lat = point[0];
  const lng = point[1];

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => map.invalidateSize());
    const timer = window.setTimeout(() => map.invalidateSize(), 180);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [map]);

  useEffect(() => {
    if (!hasPin) return;
    const zoom = Math.max(map.getZoom(), 16);
    map.flyTo([lat, lng], zoom, { duration: 0.35 });
  }, [hasPin, lat, lng, map]);

  return null;
}

function MapClick({ onMove }: { onMove: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(event) {
      onMove(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

export function VenueLeafletMap({ lat, lng, radius, onMove }: Props) {
  const point = parsePoint(lat, lng);
  const hasPin = Boolean(point);
  const center = point ?? DEFAULT_CENTER;
  const meters = Number(radius);
  const showFence = hasPin && Number.isFinite(meters) && meters >= 20;

  const icon = useMemo(() => pinIcon, []);

  return (
    <MapContainer
      className="venue-map-canvas"
      center={center}
      zoom={hasPin ? 17 : 5}
      scrollWheelZoom
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapSync point={center} hasPin={hasPin} />
      <MapClick onMove={onMove} />
      {point ? (
        <Marker
          position={point}
          draggable
          icon={icon}
          eventHandlers={{
            dragend: (event) => {
              const next = event.target.getLatLng();
              onMove(next.lat, next.lng);
            },
          }}
        />
      ) : null}
      {point && showFence ? (
        <Circle
          center={point}
          radius={meters}
          pathOptions={{ color: "#3d4fb2", fillColor: "#3d4fb2", fillOpacity: 0.12, weight: 2 }}
        />
      ) : null}
    </MapContainer>
  );
}
