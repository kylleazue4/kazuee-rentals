import { Router, type Response } from "express";
import { prisma } from "../lib/prisma";

export const adminTrackingRouter = Router();

const fail = (res: Response, status: number, error: string) => {
  res.status(status).json({ error });
};

const locationInclude = {
  vehicle: { select: { id: true, code: true, brand: true, modelName: true, plateNumber: true } },
};

// Current tracker state. The admin dashboard polls this endpoint while it is open.
adminTrackingRouter.get("/", async (_req, res) => {
  try {
    const current = await prisma.vehicleLocation.findFirst({
      where: { isTracking: true },
      include: locationInclude,
      orderBy: { updatedAt: "desc" },
    });
    res.json(current ? {
      vehicleId: current.vehicleId,
      latitude: Number(current.latitude),
      longitude: Number(current.longitude),
      accuracy: current.accuracy,
      heading: current.heading,
      speed: current.speed,
      isTracking: current.isTracking,
      startedAt: current.startedAt?.toISOString() ?? null,
      updatedAt: current.updatedAt.toISOString(),
      vehicle: { id: current.vehicle.id, code: current.vehicle.code, name: `${current.vehicle.brand} ${current.vehicle.modelName}`, plate: current.vehicle.plateNumber },
    } : null);
  } catch (error) {
    console.error("Could not load live tracking:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not load live tracking.");
  }
});

// Starting a new car stops any previous car because the demo uses one phone.
adminTrackingRouter.post("/start", async (req, res) => {
  const vehicleId = typeof req.body?.vehicleId === "string" ? req.body.vehicleId : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(vehicleId)) {
    fail(res, 400, "Please select a valid vehicle."); return;
  }
  try {
    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId }, select: { id: true } });
    if (!vehicle) { fail(res, 404, "That vehicle could not be found."); return; }
    const now = new Date();
    await prisma.$transaction([
      prisma.vehicleLocation.updateMany({ where: { isTracking: true }, data: { isTracking: false } }),
      prisma.vehicleLocation.upsert({
        where: { vehicleId },
        create: { vehicleId, latitude: 0, longitude: 0, isTracking: true, startedAt: now },
        update: { isTracking: true, startedAt: now, accuracy: null, heading: null, speed: null },
      }),
    ]);
    res.json({ ok: true, vehicleId, isTracking: true, startedAt: now.toISOString() });
  } catch (error) {
    console.error("Could not start live tracking:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not start live tracking.");
  }
});

// GPS updates are accepted only for the one vehicle currently marked as tracking.
adminTrackingRouter.post("/location", async (req, res) => {
  const body = req.body ?? {};
  const vehicleId = typeof body.vehicleId === "string" ? body.vehicleId : "";
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const optional = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : null;
  if (!vehicleId || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    fail(res, 400, "The GPS coordinates are invalid."); return;
  }
  try {
    const active = await prisma.vehicleLocation.findFirst({ where: { isTracking: true }, select: { vehicleId: true } });
    if (!active || active.vehicleId !== vehicleId) { fail(res, 409, "This vehicle is no longer selected for tracking. Please start tracking again."); return; }
    const updated = await prisma.vehicleLocation.update({
      where: { vehicleId },
      data: { latitude, longitude, accuracy: optional(body.accuracy), heading: optional(body.heading), speed: optional(body.speed) },
      select: { updatedAt: true },
    });
    res.json({ ok: true, updatedAt: updated.updatedAt.toISOString() });
  } catch (error) {
    console.error("Could not save GPS update:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not save the GPS location.");
  }
});

adminTrackingRouter.post("/stop", async (req, res) => {
  const vehicleId = typeof req.body?.vehicleId === "string" ? req.body.vehicleId : "";
  if (!vehicleId) { fail(res, 400, "No vehicle is selected."); return; }
  try {
    await prisma.vehicleLocation.updateMany({ where: { vehicleId, isTracking: true }, data: { isTracking: false } });
    res.json({ ok: true, isTracking: false });
  } catch (error) {
    console.error("Could not stop live tracking:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not stop live tracking.");
  }
});
