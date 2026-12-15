import { Router, type Response } from "express";
import { prisma } from "../lib/prisma";
import { requireUser } from "../lib/auth";
import { licenseSummary } from "../lib/license";
import { isoDay, parseDay, todayInManila } from "../lib/validate";

// Customer license routes. The PHOTOS are uploaded by the website straight into the private storage area
// (only into the customer's own folder). These routes only receive the typed details and the photo PATHS.
export const licensesRouter = Router();
licensesRouter.use(requireUser);

const fail = (res: Response, status: number, error: string) => { res.status(status).json({ error }); };
const clean = (value: unknown) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");

// GET /api/licenses/mine : the customer's latest submission, or null
licensesRouter.get("/mine", async (req, res) => {
  try {
    res.json({ license: await licenseSummary(req.user!.id) });
  } catch (error) {
    console.error("Could not load license:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not load your license details.");
  }
});

// POST /api/licenses : submit a license for review
licensesRouter.post("/", async (req, res) => {
  try {
    const user = req.user!;
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (!user.authId) { fail(res, 409, "Your account is not fully set up yet. Please log out and log in again."); return; }

    const licenseNumber = clean(body.licenseNumber).toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9 -]{3,19}$/.test(licenseNumber)) { fail(res, 400, "Please enter a valid license number (4 to 20 letters, numbers, spaces or dashes)."); return; }

    const origin = body.origin;
    if (origin !== "LOCAL" && origin !== "FOREIGN") { fail(res, 400, "Please choose whether your license is Philippine or foreign."); return; }
    const issuingCountry = clean(body.issuingCountry).toUpperCase();
    if (!/^[A-Z]{2}$/.test(issuingCountry)) { fail(res, 400, "Please choose the country that issued the license."); return; }
    if (origin === "LOCAL" && issuingCountry !== "PH") { fail(res, 400, "A Philippine license must be issued by the Philippines."); return; }
    if (origin === "FOREIGN" && issuingCountry === "PH") { fail(res, 400, "Please choose the foreign country that issued your license."); return; }

    const today = todayInManila();
    const expiry = parseDay(body.expiryDate);
    if (!expiry) { fail(res, 400, "Please enter the license expiry date."); return; }
    if (isoDay(expiry) < today) { fail(res, 400, "This license has already expired. Please submit a valid license."); return; }
    if (expiry.getUTCFullYear() > Number(today.slice(0, 4)) + 20) { fail(res, 400, "Please check the expiry date."); return; }

    let arrival: Date | null = null;
    if (origin === "FOREIGN") {
      arrival = parseDay(body.arrivalDate);
      if (!arrival) { fail(res, 400, "Please enter the date you arrived in the Philippines."); return; }
      if (isoDay(arrival) > today) { fail(res, 400, "The arrival date cannot be in the future."); return; }
      const earliest = new Date(Date.UTC(Number(today.slice(0, 4)) - 1, Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10))));
      if (arrival < earliest) { fail(res, 400, "Please check the arrival date."); return; }
    }

    if (body.consent !== true) { fail(res, 400, "Please agree to the privacy notice so we can verify your license."); return; }

    // The photo paths must be INSIDE this customer's own folder. This stops anyone pointing at another person's photo.
    const pathOk = (value: unknown): value is string =>
      typeof value === "string" && value.length <= 120 && new RegExp(`^${user.authId}/[A-Za-z0-9._-]+\\.(jpg|jpeg|png|webp)$`, "i").test(value);
    if (!pathOk(body.frontImagePath)) { fail(res, 400, "Please upload a photo of the front of your license."); return; }
    if (body.backImagePath !== undefined && body.backImagePath !== null && body.backImagePath !== "" && !pathOk(body.backImagePath)) { fail(res, 400, "The photo of the back of your license is not valid."); return; }

    // One submission at a time. A new one is allowed after a rejection, or when the approved license has expired.
    const latest = await prisma.driverLicense.findFirst({ where: { userId: user.id }, orderBy: { submittedAt: "desc" } });
    if (latest?.status === "PENDING") { fail(res, 409, "Your license is already being reviewed. Please wait for the result."); return; }
    if (latest?.status === "APPROVED" && isoDay(latest.expiryDate) >= today) { fail(res, 409, "Your license is already approved."); return; }

    await prisma.driverLicense.create({
      data: {
        userId: user.id,
        licenseNumber,
        issuingCountry,
        origin,
        expiryDate: expiry,
        arrivalDate: arrival,
        frontImagePath: body.frontImagePath,
        backImagePath: typeof body.backImagePath === "string" && body.backImagePath ? body.backImagePath : null,
        consentAt: new Date(),
      },
    });
    res.status(201).json({ license: await licenseSummary(user.id) });
  } catch (error) {
    console.error("Could not submit license:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not submit your license. Please try again.");
  }
});
