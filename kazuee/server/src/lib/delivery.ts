import { inProvince, straightKm } from "./geo";
import { NoRouteError, drivingRoute } from "./geoapify";
import { loadSettings } from "./settings";

export class DeliveryError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

// Works out the road distance, the fee and the drawn route for a delivery spot.
// The BROWSER only ever sends two numbers (latitude and longitude). Everything else is decided here.
export async function quoteDelivery(lat: unknown, lng: unknown) {
  const spot = { lat: Number(lat), lng: Number(lng) };
  if (!inProvince(spot)) throw new DeliveryError(400, "Please choose a delivery spot inside Negros Occidental.");

  const settings = await loadSettings();
  const office = { lat: Number(settings.office_lat), lng: Number(settings.office_lng) };
  const maxKm = Number(settings.max_delivery_km);

  // Quick check first, so far-away spots never cost a routing request.
  if (straightKm(office, spot) > maxKm) throw new DeliveryError(422, `Sorry, we only deliver within ${maxKm} km of our office. Please choose pickup or a closer spot.`);

  let route;
  try {
    route = await drivingRoute(office, spot);
  } catch (error) {
    if (error instanceof NoRouteError) throw new DeliveryError(422, "We could not find a driving route to that spot. Please move the pin closer to a road.");
    throw new DeliveryError(503, "Delivery quotes are unavailable right now. Please choose pickup, or try again later.");
  }
  if (route.km > maxKm) throw new DeliveryError(422, `That spot is ${route.km} km away by road. We only deliver within ${maxKm} km.`);

  const rate = Number(settings.delivery_rate_per_km);
  const fee = Math.round(Math.ceil(route.km) * rate * 100) / 100;
  return { lat: Math.round(spot.lat * 1e6) / 1e6, lng: Math.round(spot.lng * 1e6) / 1e6, distanceKm: route.km, minutes: route.minutes, fee, route: route.line };
}
