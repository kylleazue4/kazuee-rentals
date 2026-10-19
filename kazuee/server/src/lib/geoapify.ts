import type { Point } from "./geo";

const KEY = process.env.GEOAPIFY_KEY;
export const routingConfigured = Boolean(KEY && !KEY.includes("paste"));
if (!routingConfigured) console.warn("GEOAPIFY_KEY is not set in server/.env: delivery quotes are switched off (pickup still works).");

// The map service is down, not set up, or refused us.
export class RoutingUnavailableError extends Error {}
// The map service answered, but there is no driving route to that spot.
export class NoRouteError extends Error {}

export type RouteResult = { km: number; minutes: number; line: [number, number][] };

// Remembering recent answers saves your free daily credits (the same spot is often asked about twice).
const cache = new Map<string, { at: number; value: RouteResult }>();
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;

const round4 = (n: number) => n.toFixed(4);

// Keeps the drawn route light: at most about 400 points, always including the last one.
function thin(line: [number, number][]) {
  const step = Math.ceil(line.length / 400);
  if (step <= 1) return line;
  const kept = line.filter((_, i) => i % step === 0);
  const last = line[line.length - 1];
  if (kept[kept.length - 1] !== last) kept.push(last);
  return kept;
}

export async function drivingRoute(from: Point, to: Point): Promise<RouteResult> {
  if (!routingConfigured) throw new RoutingUnavailableError("not configured");

  const cacheKey = `${round4(from.lat)},${round4(from.lng)}|${round4(to.lat)},${round4(to.lng)}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  const url = `https://api.geoapify.com/v1/routing?waypoints=${from.lat},${from.lng}|${to.lat},${to.lng}&mode=drive&apiKey=${KEY}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  let response: Response;
  try {
    response = await fetch(url, { signal: controller.signal });
  } catch {
    throw new RoutingUnavailableError("network"); // never log the URL: it contains the key
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    // 401/403 = key problem, 429 = daily limit reached, 5xx = their server. Anything else = no route.
    if (response.status === 401 || response.status === 403 || response.status === 429 || response.status >= 500) throw new RoutingUnavailableError(`status ${response.status}`);
    throw new NoRouteError(`status ${response.status}`);
  }

  const data = (await response.json()) as { features?: { properties?: { distance?: number; time?: number }; geometry?: { type?: string; coordinates?: unknown } }[] };
  const feature = data.features?.[0];
  const meters = Number(feature?.properties?.distance);
  const seconds = Number(feature?.properties?.time);
  if (!feature || !Number.isFinite(meters) || meters <= 0) throw new NoRouteError("empty");

  const coordinates = feature.geometry?.coordinates;
  const raw = (feature.geometry?.type === "MultiLineString" ? (coordinates as [number, number][][]).flat() : (coordinates as [number, number][] | undefined)) ?? [];
  const value: RouteResult = {
    km: Math.round(meters / 100) / 10,
    minutes: Number.isFinite(seconds) ? Math.max(1, Math.round(seconds / 60)) : 0,
    line: thin(raw.filter((p) => Array.isArray(p) && p.length >= 2)),
  };

  if (cache.size >= CACHE_MAX) cache.clear();
  cache.set(cacheKey, { at: Date.now(), value });
  return value;
}
