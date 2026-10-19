export type Point = { lat: number; lng: number };

// Negros Occidental, roughly (a generous box). The REAL limit is the maximum delivery distance in Settings.
export const PROVINCE = { minLat: 9.0, maxLat: 11.1, minLng: 122.2, maxLng: 123.5 };

export const inProvince = (p: Point) =>
  Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.lat >= PROVINCE.minLat && p.lat <= PROVINCE.maxLat && p.lng >= PROVINCE.minLng && p.lng <= PROVINCE.maxLng;

// Straight-line ("as the crow flies") distance in km. Used only as a quick check before spending a routing request.
export function straightKm(a: Point, b: Point) {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
