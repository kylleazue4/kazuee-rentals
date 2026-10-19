import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma";
import { paymentTotals } from "../lib/bookingDto";
import { isoDay, parseDay, todayInManila } from "../lib/validate";

// Reports. Mounted under /api/admin/reports, so it is already admin-only (see routes/admin.ts).
// Everything is worked out here on the server from the real bookings and payments.
export const adminReportsRouter = Router();

const fail = (res: Response, status: number, error: string) => { res.status(status).json({ error }); };
const DAY_MS = 86_400_000;
const MAX_RANGE_DAYS = 400;
const cents = (value: unknown) => Math.round(Number(value) * 100);
const pad = (n: number) => String(n).padStart(2, "0");

// "2026-10-01" to "2026-10-31" -> the exact moments (Philippine time, UTC+8, no daylight saving) for bookings,
// and the plain days for payments (a payment's date is the day the admin entered, stored as that day at midnight UTC).
function parseRange(req: Request): { fromDay: Date; toDay: Date; start: Date; endExclusive: Date; fromText: string; toText: string } | { error: string } {
  const fromDay = parseDay(req.query.from);
  const toDay = parseDay(req.query.to);
  if (!fromDay || !toDay || toDay < fromDay) return { error: "Please choose a valid date range." };
  const days = Math.round((toDay.getTime() - fromDay.getTime()) / DAY_MS) + 1;
  if (days > MAX_RANGE_DAYS) return { error: `The date range can be at most ${MAX_RANGE_DAYS} days.` };
  const fromText = isoDay(fromDay);
  const toText = isoDay(toDay);
  const start = new Date(`${fromText}T00:00:00+08:00`);
  const endExclusive = new Date(new Date(`${toText}T00:00:00+08:00`).getTime() + DAY_MS);
  return { fromDay, toDay, start, endExclusive, fromText, toText };
}

const monthKey = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).formatToParts(date);
  return `${parts.find((p) => p.type === "year")!.value}-${parts.find((p) => p.type === "month")!.value}`;
};

// GET /api/admin/reports?from=2026-10-01&to=2026-10-31
adminReportsRouter.get("/", async (req, res) => {
  try {
    const range = parseRange(req);
    if ("error" in range) { fail(res, 400, range.error); return; }

    // The last 12 months (including this one), for the monthly chart.
    const [year, month] = todayInManila().split("-").map(Number);
    const monthKeys = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(Date.UTC(year, month - 1 - 11 + i, 1));
      return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
    });
    const chartStart = new Date(`${monthKeys[0]}-01T00:00:00+08:00`);

    const [inRange, payments, active, recent] = await Promise.all([
      prisma.booking.findMany({ where: { createdAt: { gte: range.start, lt: range.endExclusive } }, include: { vehicle: true, payments: true } }),
      prisma.payment.findMany({ where: { paidAt: { gte: range.fromDay, lte: range.toDay } }, select: { amount: true, status: true } }),
      prisma.booking.findMany({ where: { status: { in: ["APPROVED", "COMPLETED"] } }, include: { payments: true } }),
      prisma.booking.findMany({ where: { createdAt: { gte: chartStart } }, select: { createdAt: true } }),
    ]);

    // Money. Revenue is counted when the payment was RECEIVED. Refunded payments do not count as revenue.
    const revenueCents = payments.filter((p) => p.status === "PAID").reduce((sum, p) => sum + cents(p.amount), 0);
    const refundedCents = payments.filter((p) => p.status === "REFUNDED").reduce((sum, p) => sum + cents(p.amount), 0);
    const outstandingCents = active.reduce((sum, b) => {
      const { totalCents, paidCents } = paymentTotals(b);
      return sum + Math.max(0, totalCents - paidCents);
    }, 0);

    // Bookings requested in the range.
    const byStatus = { PENDING: 0, APPROVED: 0, REJECTED: 0, CANCELLED: 0, COMPLETED: 0 };
    const fulfillment = { PICKUP: 0, DELIVERY: 0 };
    const paymentStatus = { UNPAID: 0, PARTIAL: 0, PAID: 0 };
    const vehicles = new Map<string, { code: string; name: string; bookings: number; days: number }>();
    for (const b of inRange) {
      byStatus[b.status] += 1;
      fulfillment[b.fulfillment] += 1;
      if (b.status === "APPROVED" || b.status === "COMPLETED") {
        const { totalCents, paidCents } = paymentTotals(b);
        paymentStatus[paidCents >= totalCents ? "PAID" : paidCents > 0 ? "PARTIAL" : "UNPAID"] += 1;
        const entry = vehicles.get(b.vehicleId) ?? { code: b.vehicle.code, name: `${b.vehicle.brand} ${b.vehicle.modelName}`, bookings: 0, days: 0 };
        entry.bookings += 1;
        entry.days += b.days;
        vehicles.set(b.vehicleId, entry);
      }
    }

    const monthly = monthKeys.map((key) => ({ month: key, count: recent.filter((b) => monthKey(b.createdAt) === key).length }));
    const topVehicles = [...vehicles.values()].sort((a, b) => b.bookings - a.bookings || b.days - a.days).slice(0, 5);

    res.json({
      range: { from: range.fromText, to: range.toText },
      money: { revenue: revenueCents / 100, refunded: refundedCents / 100, outstanding: outstandingCents / 100 },
      bookings: { total: inRange.length, byStatus, fulfillment, paymentStatus },
      monthly,
      topVehicles,
    });
  } catch (error) {
    console.error("Could not build report:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not build the report.");
  }
});

// Spreadsheet programs run text that starts with = + - @ as a formula, so such text gets a ' in front of it.
const csvCell = (value: unknown) => {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

// GET /api/admin/reports/export?from=...&to=... : bookings requested in the range, as a CSV file.
// No email addresses or phone numbers are included: a report does not need them.
adminReportsRouter.get("/export", async (req, res) => {
  try {
    const range = parseRange(req);
    if ("error" in range) { fail(res, 400, range.error); return; }

    const rows = await prisma.booking.findMany({
      where: { createdAt: { gte: range.start, lt: range.endExclusive } },
      include: { customer: true, vehicle: true, delivery: true, payments: true },
      orderBy: { createdAt: "asc" },
    });

    const header = ["Booking ID", "Requested on", "Customer", "Vehicle", "Start date", "End date", "Days", "Pickup or delivery", "Delivery location", "Status", "Payment method", "Total (PHP)", "Paid (PHP)", "Balance (PHP)", "Payment status"];
    const lines = rows.map((b) => {
      const { totalCents, paidCents } = paymentTotals(b);
      const pay = b.status === "APPROVED" || b.status === "COMPLETED" ? (paidCents >= totalCents ? "PAID" : paidCents > 0 ? "PARTIAL" : "UNPAID") : "";
      return [
        b.code, new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(b.createdAt),
        b.customer.fullName, `${b.vehicle.brand} ${b.vehicle.modelName}`, isoDay(b.startDate), isoDay(b.endDate), b.days,
        b.fulfillment, b.delivery ? `${b.delivery.locationName}, ${b.delivery.city}` : "", b.status,
        b.paymentMethod === "ONLINE" ? "Online" : "In person",
        totalCents / 100, paidCents / 100, Math.max(0, totalCents - paidCents) / 100, pay,
      ].map(csvCell).join(",");
    });

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="kazuee-bookings-${range.fromText}-to-${range.toText}.csv"`);
    res.send(`\uFEFF${[header.map(csvCell).join(","), ...lines].join("\r\n")}\r\n`); // the first character helps Excel read accents
  } catch (error) {
    console.error("Could not export report:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not export the report.");
  }
});
