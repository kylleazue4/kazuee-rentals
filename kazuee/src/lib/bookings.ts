import { fmtRange, peso } from "./helpers";
import type { BookingData } from "../types";

// Turns a booking from the server into the row format the existing screens already use:
// [code, customer, vehicle, dates, location, total, status, payment method, PICKUP or DELIVERY]
export const bookingToRow = (b: BookingData, pickupLabel = "Kazuee Car Rentals, Talisay City"): string[] => [
  b.code,
  b.customerName,
  `${b.vehicle.brand} ${b.vehicle.model}`,
  fmtRange(b.startDate, b.endDate),
  b.delivery ? `${b.delivery.locationName}, ${b.delivery.city}` : pickupLabel,
  peso(b.total),
  b.status,
  b.paymentMethod === "ONLINE" ? "Pay online" : "Pay in person",
  b.fulfillment,
];
