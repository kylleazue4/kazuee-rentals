import { Router, type Response } from "express";
import { prisma } from "../lib/prisma";
import { requireAdmin, requireUser } from "../lib/auth";
import { adminLicensesRouter } from "./adminLicenses";
import { adminTrackingRouter } from "./adminTracking";
import { adminReportsRouter } from "./adminReports";
import { adminSettingsRouter } from "./adminSettings";
import { adminVehiclesRouter } from "./adminVehicles";
import { include, loadMany, paymentTotals, toApi } from "../lib/bookingDto";
import { isoDay, parseDay, todayInManila } from "../lib/validate";

// ADMIN routes. Every route below needs a logged-in person whose role is ADMIN in our database.
export const adminRouter = Router();
adminRouter.use(requireUser, requireAdmin);
adminRouter.use("/vehicles", adminVehiclesRouter);
adminRouter.use("/settings", adminSettingsRouter);
adminRouter.use("/reports", adminReportsRouter);
adminRouter.use("/licenses", adminLicensesRouter);
adminRouter.use("/tracking", adminTrackingRouter);

const fail = (res: Response, status: number, error: string) => { res.status(status).json({ error }); };

// GET /api/admin/bookings : every booking, newest first
adminRouter.get("/bookings", async (_req, res) => {
  try {
    res.json((await loadMany({})).map(toApi));
  } catch (error) {
    console.error("Could not load bookings:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not load bookings.");
  }
});

const NEW_STATUSES = ["APPROVED", "REJECTED", "CANCELLED", "COMPLETED"] as const;
type NewStatus = (typeof NEW_STATUSES)[number];
const isNewStatus = (value: unknown): value is NewStatus => NEW_STATUSES.includes(value as NewStatus);

// Which status changes are allowed. Rejected, cancelled and completed bookings are final.
const NEXT: Partial<Record<string, readonly NewStatus[]>> = {
  PENDING: ["APPROVED", "REJECTED", "CANCELLED"],
  APPROVED: ["COMPLETED", "CANCELLED"],
};

// PATCH /api/admin/bookings/KZR-2026-001/status   body: { "status": "APPROVED" }
adminRouter.patch("/bookings/:code/status", async (req, res) => {
  try {
    const status = (req.body ?? {}).status;
    if (!isNewStatus(status)) { fail(res, 400, "Please choose a valid status."); return; }

    const booking = await prisma.booking.findUnique({ where: { code: req.params.code }, include });
    if (!booking) { fail(res, 404, "That booking could not be found."); return; }
    if (!(NEXT[booking.status] ?? []).includes(status)) {
      fail(res, 409, `This booking is ${booking.status.toLowerCase()}, so it cannot be changed to ${status.toLowerCase()}.`);
      return;
    }

    if (status === "APPROVED") {
      const clash = await prisma.booking.findFirst({
        where: { vehicleId: booking.vehicleId, status: "APPROVED", id: { not: booking.id }, startDate: { lte: booking.endDate }, endDate: { gte: booking.startDate } },
        select: { code: true },
      });
      if (clash) { fail(res, 409, `Cannot approve: this car already has an approved booking (${clash.code}) on overlapping dates.`); return; }
    }

    const deliveryStatus = status === "APPROVED" ? "CONFIRMED" : status === "COMPLETED" ? "COMPLETED" : undefined;
    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status,
        ...(booking.delivery && deliveryStatus ? { delivery: { update: { status: deliveryStatus } } } : {}),
      },
      include,
    });
    res.json(toApi(updated));
  } catch (error) {
    // The database itself also refuses overlapping approved bookings. Show a clear message if it ever steps in.
    const text = error instanceof Error ? `${error.message} ${String((error as { cause?: unknown }).cause ?? "")}` : String(error);
    if (text.includes("bookings_no_overlapping_approved")) {
      fail(res, 409, "Cannot approve: this car already has an approved booking on overlapping dates.");
      return;
    }
    console.error("Could not update booking:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not update the booking.");
  }
});

// GET /api/admin/customers : customers with their number of bookings
adminRouter.get("/customers", async (_req, res) => {
  try {
    const rows = await prisma.user.findMany({
      where: { role: "CUSTOMER" },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { bookings: true } } },
    });
    res.json(rows.map((u, i) => ({
      id: u.id,
      code: `KZC-${String(i + 1).padStart(3, "0")}`,
      name: u.fullName,
      email: u.email,
      phone: u.phone ?? "",
      city: u.city ?? "",
      bookings: u._count.bookings,
    })));
  } catch (error) {
    console.error("Could not load customers:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not load customers.");
  }
});

// ---- Payments (in person only for now; online payment arrives in Phase 6) ----

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
const errorCode = (error: unknown) => (typeof error === "object" && error !== null && "code" in error ? (error as { code?: string }).code : undefined);
const pesos = (centavos: number) => `\u20b1${(centavos / 100).toLocaleString("en-PH", { maximumFractionDigits: 2 })}`;

// POST /api/admin/bookings/KZR-2026-001/payments   body: { "amount": 50000, "notes": "Cash", "paidAt": "2026-10-16" }
adminRouter.post("/bookings/:code/payments", async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;

    const amount = typeof body.amount === "number" ? body.amount : typeof body.amount === "string" ? Number(body.amount) : NaN;
    if (!Number.isFinite(amount) || amount <= 0) { fail(res, 400, "Please enter an amount greater than zero."); return; }
    const amountCents = Math.round(amount * 100);
    if (Math.abs(amount * 100 - amountCents) > 1e-6) { fail(res, 400, "Amounts can have at most 2 decimal places."); return; }

    const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 100) : "";
    const today = todayInManila();
    const paidDay = body.paidAt === undefined ? parseDay(today) : parseDay(body.paidAt);
    if (!paidDay) { fail(res, 400, "Please choose a valid date."); return; }
    if (isoDay(paidDay) > today) { fail(res, 400, "The payment date cannot be in the future."); return; }

    // The checks and the save happen together, so two payments at the same moment cannot overpay a booking.
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const updated = await prisma.$transaction(async (tx) => {
          const booking = await tx.booking.findUnique({ where: { code: req.params.code }, include });
          if (!booking) throw new HttpError(404, "That booking could not be found.");
          if (booking.status !== "APPROVED" && booking.status !== "COMPLETED") {
            throw new HttpError(409, "Payments can only be recorded for approved or completed bookings.");
          }
          const { totalCents, paidCents } = paymentTotals(booking);
          const balanceCents = totalCents - paidCents;
          if (balanceCents <= 0) throw new HttpError(409, "This booking is already fully paid.");
          if (amountCents > balanceCents) throw new HttpError(409, `That is more than the remaining balance (${pesos(balanceCents)}).`);

          const prefix = `KZT-${today.slice(0, 4)}-`;
          const existing = await tx.payment.count({ where: { code: { startsWith: prefix } } });
          await tx.payment.create({
            data: {
              code: `${prefix}${String(existing + 1 + attempt).padStart(3, "0")}`,
              bookingId: booking.id,
              amount: amountCents / 100,
              method: "IN_PERSON",
              status: "PAID",
              notes: notes || null,
              paidAt: paidDay,
            },
          });
          return tx.booking.findUniqueOrThrow({ where: { id: booking.id }, include });
        }, { isolationLevel: "Serializable" });
        res.status(201).json(toApi(updated));
        return;
      } catch (error) {
        if (error instanceof HttpError) { fail(res, error.status, error.message); return; }
        // P2002 = two payments picked the same code, P2034 = two changes collided. Try again.
        if (errorCode(error) === "P2002" || errorCode(error) === "P2034") continue;
        throw error;
      }
    }
    fail(res, 409, "Another change happened at the same time. Please try again.");
  } catch (error) {
    console.error("Could not record payment:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not record the payment.");
  }
});

// PATCH /api/admin/payments/KZT-2026-001/refund : payments are never deleted, only marked as refunded
adminRouter.patch("/payments/:code/refund", async (req, res) => {
  try {
    const payment = await prisma.payment.findUnique({ where: { code: req.params.code } });
    if (!payment) { fail(res, 404, "That payment could not be found."); return; }
    if (payment.status !== "PAID") { fail(res, 409, "Only a received payment can be marked as refunded."); return; }
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "REFUNDED" } });
    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: payment.bookingId }, include });
    res.json(toApi(booking));
  } catch (error) {
    console.error("Could not refund payment:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not refund the payment.");
  }
});

// PATCH /api/admin/bookings/KZR-2026-001/delivery   body: { "status": "IN_PROGRESS" }
// A delivery moves one step at a time: PENDING -> CONFIRMED -> IN_PROGRESS -> COMPLETED.
const DELIVERY_NEXT: Record<string, string> = { PENDING: "CONFIRMED", CONFIRMED: "IN_PROGRESS", IN_PROGRESS: "COMPLETED" };
adminRouter.patch("/bookings/:code/delivery", async (req, res) => {
  try {
    const status = (req.body ?? {}).status;
    if (status !== "CONFIRMED" && status !== "IN_PROGRESS" && status !== "COMPLETED") { fail(res, 400, "Please choose a valid delivery status."); return; }

    const booking = await prisma.booking.findUnique({ where: { code: req.params.code }, include });
    if (!booking) { fail(res, 404, "That booking could not be found."); return; }
    if (!booking.delivery) { fail(res, 409, "This booking is for pickup, so there is no delivery to update."); return; }
    if (booking.status !== "APPROVED" && booking.status !== "COMPLETED") { fail(res, 409, "Only approved bookings can be delivered. Approve the booking first."); return; }
    if (DELIVERY_NEXT[booking.delivery.status] !== status) {
      fail(res, 409, `The delivery is ${booking.delivery.status.toLowerCase().replace("_", " ")}, so it cannot be changed to ${status.toLowerCase().replace("_", " ")}.`);
      return;
    }
    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.booking.update({
        where: { id: booking.id },
        data: { delivery: { update: { status, ...(status === "COMPLETED" ? { deliveredAt: new Date() } : {}) } } },
        include,
      });
      if (status === "COMPLETED") {
        await tx.vehicleLocation.updateMany({ where: { vehicleId: booking.vehicleId, isTracking: true }, data: { isTracking: false } });
      }
      return changed;
    });
    res.json(toApi(updated));
  } catch (error) {
    console.error("Could not update delivery:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not update the delivery.");
  }
});
