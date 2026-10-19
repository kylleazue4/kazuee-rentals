import { Router } from "express";
import { prisma } from "../lib/prisma";
import { isUuid, parseDay } from "../lib/validate";
import { listVehiclesWithStatus } from "../lib/vehicleStatus";

export const vehiclesRouter = Router();

type VehicleRow = Awaited<ReturnType<typeof prisma.vehicle.findMany>>[number];

// The shape the website expects (the database column names are translated here).
const toApi = (v: VehicleRow, status: string) => ({
  id: v.id,
  code: v.code,
  brand: v.brand,
  model: v.modelName,
  type: v.type,
  year: v.year,
  color: v.color,
  plate: v.plateNumber,
  rate: Number(v.dailyRate),
  status,
  image: v.imageUrl ?? "",
  description: v.description ?? "",
});

// GET /api/vehicles : all cars, in code order (KZV-001, KZV-002, ...)
vehiclesRouter.get("/", async (_req, res) => {
  try {
    const rows = await listVehiclesWithStatus();
    res.json(rows.map((r) => toApi(r.vehicle, r.status)));
  } catch (error) {
    console.error("Could not load vehicles:", error instanceof Error ? error.message : error);
    res.status(500).json({ error: "Could not load vehicles." });
  }
});

// GET /api/vehicles/:id/availability?start=2026-11-16&end=2026-11-18
// A car is NOT available if an APPROVED booking overlaps those dates.
vehiclesRouter.get("/:id/availability", async (req, res) => {
  const start = parseDay(req.query.start);
  const end = parseDay(req.query.end);
  if (!isUuid(req.params.id) || !start || !end || end < start) {
    res.status(400).json({ error: "Invalid request." });
    return;
  }
  try {
    const clash = await prisma.booking.findFirst({
      where: { vehicleId: req.params.id, status: "APPROVED", startDate: { lte: end }, endDate: { gte: start } },
      select: { id: true },
    });
    res.json({ available: !clash });
  } catch (error) {
    console.error("Availability check failed:", error instanceof Error ? error.message : error);
    res.status(500).json({ error: "Could not check availability." });
  }
});
