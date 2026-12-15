import { Router, type Response } from "express";
import { prisma } from "../lib/prisma";
import { requireUser } from "../lib/auth";
import { licenseProblemFor } from "../lib/license";
import { loadSettings } from "../lib/settings";
import { DeliveryError, quoteDelivery } from "../lib/delivery";
import { include, loadMany, toApi } from "../lib/bookingDto";
import { dayCount, isUuid, isoDay, parseDay, todayInManila } from "../lib/validate";

export const bookingsRouter = Router();

// Every booking route needs a logged-in person, and only ever touches THEIR OWN bookings.
bookingsRouter.use(requireUser);

const fail = (res: Response, status: number, error: string) => { res.status(status).json({ error }); };
const isUniqueViolation = (error: unknown) => typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "P2002";

// GET /api/bookings/mine : the logged-in customer's bookings, newest first
bookingsRouter.get("/mine", async (req, res) => {
  try {
    res.json((await loadMany({ customerId: req.user!.id })).map(toApi));
  } catch (error) {
    console.error("Could not load bookings:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not load your bookings.");
  }
});


// GET /api/bookings/:code/tracking : only the customer who owns this active delivery can see its GPS.
bookingsRouter.get("/:code/tracking", async (req, res) => {
  try {
    const booking = await prisma.booking.findFirst({
      where: { code: req.params.code, customerId: req.user!.id, fulfillment: "DELIVERY" },
      select: { id: true, vehicleId: true, delivery: { select: { status: true } } },
    });
    if (!booking || !booking.delivery) { fail(res, 404, "That delivery could not be found."); return; }
    if (booking.delivery.status !== "IN_PROGRESS") { res.json({ available: false, status: booking.delivery.status }); return; }
    const location = await prisma.vehicleLocation.findUnique({ where: { vehicleId: booking.vehicleId } });
    if (!location) { res.json({ available: false, status: booking.delivery.status }); return; }
    const ageMs = Date.now() - location.updatedAt.getTime();
    const fresh = location.isTracking && ageMs <= 30000;
    res.json({
      available: true, isLive: fresh, latitude: Number(location.latitude), longitude: Number(location.longitude),
      accuracy: location.accuracy, updatedAt: location.updatedAt.toISOString(), status: booking.delivery.status,
    });
  } catch (error) {
    console.error("Could not load customer delivery tracking:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not load delivery tracking.");
  }
});

// POST /api/bookings : create a rental request. The SERVER works out the price, never the browser.
bookingsRouter.post("/", async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;

    const start = parseDay(body.startDate);
    const end = parseDay(body.endDate);
    if (!start || !end) { fail(res, 400, "Please choose valid start and end dates."); return; }
    if (isoDay(start) < todayInManila()) { fail(res, 400, "The start date cannot be in the past."); return; }
    if (end < start) { fail(res, 400, "The end date must be on or after the start date."); return; }
    const days = dayCount(start, end);
    const settings = await loadSettings();
    const maxDays = Number(settings.max_rental_days);
    if (days > maxDays) { fail(res, 400, `Rentals can be at most ${maxDays} days. Please contact us for longer rentals.`); return; }

    // No approved license, no rental. This is checked HERE, so skipping the website does not skip the rule.
    const licenseProblem = await licenseProblemFor(req.user!, end);
    if (licenseProblem) { fail(res, 403, licenseProblem); return; }

    if (body.fulfillment !== "PICKUP" && body.fulfillment !== "DELIVERY") { fail(res, 400, "Please choose pickup or delivery."); return; }
    if (body.paymentMethod !== "IN_PERSON" && body.paymentMethod !== "ONLINE") { fail(res, 400, "Please choose a valid payment method."); return; }
    const online = body.paymentMethod === "ONLINE";
    const onlineBody = (body.onlinePayment ?? {}) as Record<string, unknown>;
    const provider = onlineBody.provider;
    if (online && !["GCASH", "MAYA", "CARD"].includes(String(provider))) { fail(res, 400, "Please choose GCash, Maya, or card for the demo payment."); return; }
    const providerReference = typeof onlineBody.referenceNumber === "string" ? onlineBody.referenceNumber.trim().slice(0, 60) : "";
    if (online && (provider === "GCASH" || provider === "MAYA") && !providerReference) { fail(res, 400, "A demo reference number is required for GCash or Maya."); return; }
    if (!isUuid(body.vehicleId)) { fail(res, 400, "Please choose a car."); return; }

    const vehicle = await prisma.vehicle.findUnique({ where: { id: body.vehicleId } });
    if (!vehicle) { fail(res, 404, "That car could not be found."); return; }
    if (vehicle.status === "UNAVAILABLE") { fail(res, 409, "Sorry, this car is not available for rent."); return; }

    const clash = await prisma.booking.findFirst({
      where: { vehicleId: vehicle.id, status: "APPROVED", startDate: { lte: end }, endDate: { gte: start } },
      select: { id: true },
    });
    if (clash) { fail(res, 409, "Sorry, this car is already booked for some of those dates. Please choose other dates."); return; }

    // Delivery: the browser sends only the pin position and a label. Distance and fee are worked out here.
    let delivery: Awaited<ReturnType<typeof quoteDelivery>> | undefined;
    let deliveryLabel = "";
    let deliveryCity = "";
    let deliveryFee = 0;
    if (body.fulfillment === "DELIVERY") {
      const d = (body.delivery ?? {}) as Record<string, unknown>;
      const clean = (value: unknown) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");
      deliveryLabel = clean(d.label);
      deliveryCity = clean(d.city) || "Negros Occidental";
      if (!deliveryLabel) { fail(res, 400, "Please choose a delivery location on the map."); return; }
      if (deliveryLabel.length > 120 || deliveryCity.length > 80) { fail(res, 400, "The delivery address is too long."); return; }
      try {
        delivery = await quoteDelivery(d.lat, d.lng);
      } catch (error) {
        if (error instanceof DeliveryError) { fail(res, error.status, error.message); return; }
        throw error;
      }
      deliveryFee = delivery.fee;
    }

    const rentalFee = days * Number(vehicle.dailyRate);
    const customer = req.user!; // the real logged-in customer

    // Booking codes look like KZR-2026-001. If two requests race for the same number, try the next one.
    const prefix = `KZR-${start.getUTCFullYear()}-`;
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await prisma.booking.count({ where: { code: { startsWith: prefix } } });
      const code = `${prefix}${String(existing + 1 + attempt).padStart(3, "0")}`;
      try {
        const created = await prisma.booking.create({
          data: {
            code,
            customerId: customer.id,
            vehicleId: vehicle.id,
            startDate: start,
            endDate: end,
            days,
            rentalFee,
            deliveryFee,
            total: rentalFee + deliveryFee,
            fulfillment: body.fulfillment,
            paymentMethod: online ? "ONLINE" : "IN_PERSON",
            ...(delivery
              ? { delivery: { create: { locationName: deliveryLabel, city: deliveryCity, latitude: delivery.lat, longitude: delivery.lng, distanceKm: delivery.distanceKm, fee: delivery.fee } } }
              : {}),
            ...(online ? {
              payments: {
                create: {
                  code: `KZP-${start.getUTCFullYear()}-${String((await prisma.payment.count({ where: { code: { startsWith: `KZP-${start.getUTCFullYear()}-` } } })) + attempt + 1).padStart(4, "0")}`,
                  amount: rentalFee + deliveryFee,
                  method: "ONLINE",
                  status: "PAID",
                  providerReference: provider === "CARD" ? `DEMO-CARD-${Date.now()}` : providerReference,
                  notes: `${provider === "GCASH" ? "GCash" : provider === "MAYA" ? "Maya" : "Credit / Debit Card"} (DEMO - SIMULATED)`,
                  paidAt: new Date(),
                },
              },
            } : {}),
          },
          include,
        });
        res.status(201).json(toApi(created));
        return;
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
      }
    }
    fail(res, 500, "Could not create the booking. Please try again.");
  } catch (error) {
    console.error("Could not create booking:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not create the booking. Please try again.");
  }
});
