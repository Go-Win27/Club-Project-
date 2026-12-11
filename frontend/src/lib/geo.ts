export type GeoPlace = {
  label: string;
  lat: string;
  lng: string;
};

export function parseMapsLocation(input: string): { lat: number; lng: number; label?: string } | null {
  const raw = input.trim();
  if (!raw) return null;
  const decoded = decodeURIComponent(raw.replace(/\+/g, " "));

  let label: string | undefined;
  const place = decoded.match(/\/maps\/place\/([^/@]+)/);
  if (place?.[1]) label = place[1].trim();

  const data = decoded.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (data) return point(Number(data[1]), Number(data[2]), label);

  const at = decoded.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (at) return point(Number(at[1]), Number(at[2]), label);

  const query = decoded.match(/[?&](?:q|query|ll|destination|center)=(-?\d+(?:\.\d+)?)[,+\s]+(-?\d+(?:\.\d+)?)/i);
  if (query) return point(Number(query[1]), Number(query[2]), label);

  const pair = decoded.match(/^(-?\d{1,3}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})$/);
  if (pair) return point(Number(pair[1]), Number(pair[2]), label);

  return null;
}

function point(lat: number, lng: number, label?: string) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat: Number(lat.toFixed(7)), lng: Number(lng.toFixed(7)), ...(label ? { label } : {}) };
}

export function looksLikeMapsUrl(value: string) {
  return /https?:\/\/\S*(maps\.google|google\.com\/maps|maps\.app\.goo\.gl|goo\.gl\/maps|maps\.apple\.com)/i.test(value);
}

export function googleMapsEmbedSrc(lat?: string, lng?: string, query?: string) {
  if (lat && lng) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}&z=17&output=embed`;
  }
  if (query?.trim()) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(query.trim())}&z=15&output=embed`;
  }
  return null;
}

export function googleMapsOpenUrl(lat?: string, lng?: string, query?: string) {
  if (lat && lng) return `https://www.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}`;
  if (query?.trim()) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;
  return "https://www.google.com/maps";
}

export function formatCoord(value: string) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(6) : value;
}
