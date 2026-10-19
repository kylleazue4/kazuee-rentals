import { Router, type Response } from "express";
import { prisma } from "../lib/prisma";
import { isUuid } from "../lib/validate";

// Vehicle management. Mounted under /api/admin/vehicles, so it is already admin-only (see routes/admin.ts).
export const adminVehiclesRouter = Router();

const fail = (res: Response, status: number, error: string) => { res.status(status).json({ error }); };
const errorCode = (error: unknown) => (typeof error === "object" && error !== null && "code" in error ? (error as { code?: string }).code : undefined);

// Photos must come from OUR Supabase bucket. This stops anyone saving a link to some other website.
const PHOTO_PREFIX = `${(process.env.SUPABASE_URL ?? "").replace(/\/+$/, "")}/storage/v1/object/public/vehicle-photos/`;
const isOurPhoto = (url: string) => url.startsWith(PHOTO_PREFIX) && url.length > PHOTO_PREFIX.length && url.length <= 500 && !/\s/.test(url) && !url.includes("..");

type VehicleInput = { brand: string; modelName: string; type: string; color: string; plateNumber: string; year: number; dailyRate: number; description: string; imageUrl?: string };

// Never trust the browser: every value is checked here.
function parse(body: Record<string, unknown>): { data: VehicleInput } | { error: string } {
  const field = (value: unknown) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");
  const brand = field(body.brand);
  const modelName = field(body.model);
  const type = field(body.type);
  const color = field(body.color);
  const plateNumber = field(body.plate).toUpperCase();
  const description = field(body.description);

  const required: [string, string, number][] = [["Brand", brand, 40], ["Model", modelName, 60], ["Type", type, 40], ["Color", color, 30], ["Plate number", plateNumber, 20]];
  for (const [label, value, max] of required) {
    if (!value) return { error: `${label} is required.` };
    if (value.length > max) return { error: `${label} must be at most ${max} characters.` };
  }
  if (description.length > 500) return { error: "The description must be at most 500 characters." };

  const year = Number(body.year);
  const latestYear = new Date().getFullYear() + 1;
  if (!Number.isInteger(year) || year < 1990 || year > latestYear) return { error: `The year must be between 1990 and ${latestYear}.` };

  const dailyRate = typeof body.rate === "number" ? body.rate : Number(body.rate);
  if (!Number.isFinite(dailyRate) || dailyRate <= 0 || dailyRate > 1_000_000) return { error: "The daily rate must be more than 0 and at most 1,000,000 pesos." };
  if (Math.abs(dailyRate * 100 - Math.round(dailyRate * 100)) > 1e-6) return { error: "The daily rate can have at most 2 decimal places." };

  const imageUrl = typeof body.imageUrl === "string" && body.imageUrl.trim() ? body.imageUrl.trim() : undefined;
  return { data: { brand, modelName, type, color, plateNumber, year, dailyRate, description, imageUrl } };
}

// POST /api/admin/vehicles : add a car (the code, like KZV-009, is created here)
adminVehiclesRouter.post("/", async (req, res) => {
  try {
    const parsed = parse((req.body ?? {}) as Record<string, unknown>);
    if ("error" in parsed) { fail(res, 400, parsed.error); return; }
    const d = parsed.data;
    if (!d.imageUrl || !isOurPhoto(d.imageUrl)) { fail(res, 400, "Please upload a photo of the car."); return; }
    if (await prisma.vehicle.findUnique({ where: { plateNumber: d.plateNumber } })) { fail(res, 409, "A car with that plate number already exists."); return; }

    const last = await prisma.vehicle.findFirst({ orderBy: { code: "desc" }, select: { code: true } });
    const start = last ? Number(last.code.replace(/\D/g, "")) + 1 : 1;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const created = await prisma.vehicle.create({
          data: {
            code: `KZV-${String(start + attempt).padStart(3, "0")}`,
            brand: d.brand, modelName: d.modelName, type: d.type, color: d.color, year: d.year,
            plateNumber: d.plateNumber, dailyRate: d.dailyRate, description: d.description || null,
            imageUrl: d.imageUrl, status: "AVAILABLE",
          },
        });
        res.status(201).json({ id: created.id, code: created.code });
        return;
      } catch (error) {
        if (errorCode(error) !== "P2002") throw error; // two admins picked the same code: try the next one
      }
    }
    fail(res, 409, "Could not add the car. Please try again.");
  } catch (error) {
    console.error("Could not add vehicle:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not add the car.");
  }
});

// PUT /api/admin/vehicles/:id : edit a car (the photo only changes if a new one is sent)
adminVehiclesRouter.put("/:id", async (req, res) => {
  try {
    if (!isUuid(req.params.id)) { fail(res, 400, "Invalid car."); return; }
    const existing = await prisma.vehicle.findUnique({ where: { id: req.params.id } });
    if (!existing) { fail(res, 404, "That car could not be found."); return; }

    const parsed = parse((req.body ?? {}) as Record<string, unknown>);
    if ("error" in parsed) { fail(res, 400, parsed.error); return; }
    const d = parsed.data;
    if (d.imageUrl !== undefined && d.imageUrl !== existing.imageUrl && !isOurPhoto(d.imageUrl)) { fail(res, 400, "Please upload the photo again."); return; }
    if (await prisma.vehicle.findFirst({ where: { plateNumber: d.plateNumber, id: { not: existing.id } } })) { fail(res, 409, "Another car already has that plate number."); return; }

    await prisma.vehicle.update({
      where: { id: existing.id },
      data: {
        brand: d.brand, modelName: d.modelName, type: d.type, color: d.color, year: d.year,
        plateNumber: d.plateNumber, dailyRate: d.dailyRate, description: d.description || null,
        ...(d.imageUrl ? { imageUrl: d.imageUrl } : {}),
      },
    });
    res.json({ ok: true });
  } catch (error) {
    console.error("Could not update vehicle:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not save the car.");
  }
});

// PATCH /api/admin/vehicles/:id/availability   body: { "unavailable": true }
// Only this flag is set by hand. Available / Reserved / Rented are worked out from bookings.
adminVehiclesRouter.patch("/:id/availability", async (req, res) => {
  try {
    const unavailable = (req.body ?? {}).unavailable;
    if (!isUuid(req.params.id) || typeof unavailable !== "boolean") { fail(res, 400, "Invalid request."); return; }
    const existing = await prisma.vehicle.findUnique({ where: { id: req.params.id } });
    if (!existing) { fail(res, 404, "That car could not be found."); return; }
    await prisma.vehicle.update({ where: { id: existing.id }, data: { status: unavailable ? "UNAVAILABLE" : "AVAILABLE" } });
    res.json({ ok: true });
  } catch (error) {
    console.error("Could not change availability:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not change the car's availability.");
  }
});

// DELETE /api/admin/vehicles/:id : only allowed if the car has never been booked
adminVehiclesRouter.delete("/:id", async (req, res) => {
  const bookedMessage = "This car has booking history, so it cannot be deleted. Mark it unavailable instead.";
  try {
    if (!isUuid(req.params.id)) { fail(res, 400, "Invalid car."); return; }
    const existing = await prisma.vehicle.findUnique({ where: { id: req.params.id } });
    if (!existing) { fail(res, 404, "That car could not be found."); return; }
    if ((await prisma.booking.count({ where: { vehicleId: existing.id } })) > 0) { fail(res, 409, bookedMessage); return; }
    await prisma.vehicle.delete({ where: { id: existing.id } });
    res.json({ ok: true });
  } catch (error) {
    if (errorCode(error) === "P2003") { fail(res, 409, bookedMessage); return; }
    console.error("Could not delete vehicle:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not delete the car.");
  }
});
