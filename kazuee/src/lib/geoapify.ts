// Browser side of the map service. This uses the WEBSITE key, which is public by design and restricted
// to this website's address in the Geoapify dashboard. The server key is never used here.
const KEY = import.meta.env.VITE_GEOAPIFY_KEY as string | undefined;

export const geoapifyConfigured = Boolean(KEY && !KEY.includes("paste"));
export const mapStyleUrl = `https://maps.geoapify.com/v1/styles/osm-bright/style.json?apiKey=${KEY}`;

export type Place = { label: string; city: string; lat: number; lng: number };

// Address suggestions, kept inside Negros Occidental (west, south, east, north).
export async function searchPlaces(text: string, near: { lat: number; lng: number }, signal?: AbortSignal): Promise<Place[]> {
  const url = new URL("https://api.geoapify.com/v1/geocode/autocomplete");
  url.searchParams.set("text", text);
  url.searchParams.set("filter", "rect:122.2,9.0,123.5,11.1");
  url.searchParams.set("bias", `proximity:${near.lng},${near.lat}`);
  url.searchParams.set("limit", "5");
  url.searchParams.set("lang", "en");
  url.searchParams.set("apiKey", KEY as string);
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Address search is unavailable right now.");
  const data = (await response.json()) as { features?: { properties?: Record<string, unknown> }[] };
  return (data.features ?? [])
    .map((f) => f.properties ?? {})
    .map((p) => ({ label: String(p.formatted ?? ""), city: String(p.city ?? p.county ?? ""), lat: Number(p.lat), lng: Number(p.lon) }))
    .filter((p) => p.label && Number.isFinite(p.lat) && Number.isFinite(p.lng));
}

// The address of a spot on the map.
export async function reverseGeocode(lat: number, lng: number, signal?: AbortSignal): Promise<{ label: string; city: string } | null> {
  const url = new URL("https://api.geoapify.com/v1/geocode/reverse");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("lang", "en");
  url.searchParams.set("apiKey", KEY as string);
  const response = await fetch(url, { signal });
  if (!response.ok) return null;
  const data = (await response.json()) as { features?: { properties?: Record<string, unknown> }[] };
  const p = data.features?.[0]?.properties;
  if (!p) return null;
  return { label: String(p.formatted ?? p.address_line1 ?? ""), city: String(p.city ?? p.county ?? "") };
}
