import { prisma } from "./prisma";
import { isoDay } from "./validate";

// Shared by the customer routes and the admin routes, so a booking always looks the same.
export const include = {
  customer: true,
  vehicle: true,
  delivery: true,
  payments: { orderBy: { createdAt: "asc" } },
} as const;

export async function loadMany(where: { customerId?: string }) {
  return prisma.booking.findMany({ where, include, orderBy: { createdAt: "desc" } });
}
export type BookingRow = Awaited<ReturnType<typeof loadMany>>[number];

// Money is counted in centavos (whole numbers) so adding amounts never gives 0.1 + 0.2 style mistakes.
const cents = (value: unknown) => Math.round(Number(value) * 100);

// Only payments with status PAID count. Refunded ones do not.
export function paymentTotals(b: { total: unknown; payments: { amount: unknown; status: string }[] }) {
  const totalCents = cents(b.total);
  const paidCents = b.payments.filter((p) => p.status === "PAID").reduce((sum, p) => sum + cents(p.amount), 0);
  return { totalCents, paidCents };
}

// The shape the website expects.
export const toApi = (b: BookingRow) => {
  const { totalCents, paidCents } = paymentTotals(b);
  return {
    id: b.id,
    code: b.code,
    customerName: b.customer.fullName,
    customerEmail: b.customer.email,
    customerPhone: b.customer.phone ?? "",
    customerAddress: b.customer.address ?? "",
    customerCity: b.customer.city ?? "",
    vehicle: { id: b.vehicle.id, brand: b.vehicle.brand, model: b.vehicle.modelName },
    startDate: isoDay(b.startDate),
    endDate: isoDay(b.endDate),
    days: b.days,
    rentalFee: Number(b.rentalFee),
    deliveryFee: Number(b.deliveryFee),
    total: Number(b.total),
    fulfillment: b.fulfillment,
    status: b.status,
    paymentMethod: b.paymentMethod,
    updatedAt: b.updatedAt.toISOString(),
    // Payment status is WORKED OUT from the payments received: nothing = UNPAID, some = PARTIAL, all = PAID.
    paid: paidCents / 100,
    balance: Math.max(0, totalCents - paidCents) / 100,
    paymentStatus: paidCents >= totalCents ? "PAID" : paidCents > 0 ? "PARTIAL" : "UNPAID",
    payments: b.payments.map((p) => ({
      code: p.code,
      amount: Number(p.amount),
      method: p.method,
      notes: p.notes ?? "",
      providerReference: p.providerReference ?? "",
      status: p.status,
      paidAt: p.paidAt ? isoDay(p.paidAt) : null,
      createdAt: p.createdAt.toISOString(),
    })),
    delivery: b.delivery
      ? { locationName: b.delivery.locationName, city: b.delivery.city, latitude: Number(b.delivery.latitude), longitude: Number(b.delivery.longitude), distanceKm: Number(b.delivery.distanceKm), status: b.delivery.status }
      : null,
  };
};
