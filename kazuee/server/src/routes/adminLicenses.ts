import { Router, type Response } from "express";
import { createClient } from "@supabase/supabase-js";
import { prisma } from "../lib/prisma";
import { maskLicenseNumber } from "../lib/license";
import { isUuid, isoDay, todayInManila } from "../lib/validate";


const storageUrl = process.env.SUPABASE_URL;
const storageSecret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const storageBucket = process.env.SUPABASE_LICENSE_BUCKET ?? "driver-licenses";
const storageAdmin = storageUrl && storageSecret
  ? createClient(storageUrl, storageSecret, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

// License review. Mounted under /api/admin/licenses, so it is already admin-only (see routes/admin.ts).
// The photos are NOT sent through here. The admin's browser opens them with short-lived links.
export const adminLicensesRouter = Router();

const fail = (res: Response, status: number, error: string) => { res.status(status).json({ error }); };

const include = {
  user: { select: { fullName: true, email: true, phone: true } },
  reviewedBy: { select: { fullName: true } },
} as const;
async function loadOne(id: string) { return prisma.driverLicense.findUnique({ where: { id }, include }); }
type Row = NonNullable<Awaited<ReturnType<typeof loadOne>>>;

const day = (d: Date | null) => (d ? isoDay(d) : null);

// GET /api/admin/licenses?status=PENDING : the review queue (numbers are partly hidden here)
adminLicensesRouter.get("/", async (req, res) => {
  try {
    const status = req.query.status;
    const where = status === "PENDING" || status === "APPROVED" || status === "REJECTED" ? { status } : {};
    const rows = await prisma.driverLicense.findMany({ where, include, orderBy: { submittedAt: "desc" }, take: 200 });
    res.json(rows.map((l) => ({
      id: l.id,
      status: l.status,
      origin: l.origin,
      issuingCountry: l.issuingCountry,
      maskedNumber: maskLicenseNumber(l.licenseNumber),
      expiryDate: day(l.expiryDate),
      submittedAt: l.submittedAt.toISOString(),
      customerName: l.user.fullName,
      customerEmail: l.user.email,
    })));
  } catch (error) {
    console.error("Could not list licenses:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not load the licenses.");
  }
});

const detail = (l: Row) => ({
  id: l.id,
  status: l.status,
  origin: l.origin,
  issuingCountry: l.issuingCountry,
  licenseNumber: l.licenseNumber, // the FULL number: admin review screen only
  expiryDate: day(l.expiryDate),
  arrivalDate: day(l.arrivalDate),
  frontImagePath: l.frontImagePath,
  backImagePath: l.backImagePath,
  rejectionReason: l.rejectionReason,
  submittedAt: l.submittedAt.toISOString(),
  reviewedAt: l.reviewedAt ? l.reviewedAt.toISOString() : null,
  reviewedBy: l.reviewedBy?.fullName ?? null,
  customer: { name: l.user.fullName, email: l.user.email, phone: l.user.phone },
});

// GET /api/admin/licenses/:id : one submission, with everything the admin needs to decide
adminLicensesRouter.get("/:id", async (req, res) => {
  try {
    if (!isUuid(req.params.id)) { fail(res, 400, "Invalid license."); return; }
    const license = await loadOne(req.params.id);
    if (!license) { fail(res, 404, "That license could not be found."); return; }
    res.json(detail(license));
  } catch (error) {
    console.error("Could not load license:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not load the license.");
  }
});

// GET /api/admin/licenses/:id/photos : short-lived links for an authenticated administrator only.
adminLicensesRouter.get("/:id/photos", async (req, res) => {
  try {
    if (!isUuid(req.params.id)) { fail(res, 400, "Invalid license."); return; }
    if (!storageAdmin) { fail(res, 503, "Secure photo viewing is not configured. Add SUPABASE_SECRET_KEY to server/.env."); return; }
    const license = await prisma.driverLicense.findUnique({ where: { id: req.params.id }, select: { frontImagePath: true, backImagePath: true } });
    if (!license) { fail(res, 404, "That license could not be found."); return; }
    const paths = [license.frontImagePath, license.backImagePath].filter((p): p is string => Boolean(p));
    const signed = await Promise.all(paths.map((path) => storageAdmin!.storage.from(storageBucket).createSignedUrl(path, 60)));
    const failed = signed.find((item) => item.error);
    if (failed?.error) { console.error("Could not sign license photo:", failed.error.message); fail(res, 502, "Could not create secure photo links. Check the private storage bucket and file paths."); return; }
    res.json({ frontUrl: signed[0]?.data?.signedUrl ?? null, backUrl: license.backImagePath ? signed[1]?.data?.signedUrl ?? null : null, expiresIn: 60 });
  } catch (error) {
    console.error("Could not create license photo links:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not create secure photo links.");
  }
});

// PATCH /api/admin/licenses/:id/review   body: { "decision": "APPROVED" } or { "decision": "REJECTED", "reason": "Photo is blurry" }
adminLicensesRouter.patch("/:id/review", async (req, res) => {
  try {
    if (!isUuid(req.params.id)) { fail(res, 400, "Invalid license."); return; }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const decision = body.decision;
    if (decision !== "APPROVED" && decision !== "REJECTED") { fail(res, 400, "Please choose approve or reject."); return; }

    const reason = typeof body.reason === "string" ? body.reason.trim().replace(/\s+/g, " ") : "";
    if (decision === "REJECTED" && (reason.length < 3 || reason.length > 150)) { fail(res, 400, "Please give a reason (3 to 150 characters) so the customer knows what to fix."); return; }

    const license = await loadOne(req.params.id);
    if (!license) { fail(res, 404, "That license could not be found."); return; }
    if (license.status !== "PENDING") { fail(res, 409, `This license was already ${license.status.toLowerCase()}.`); return; }
    if (decision === "APPROVED" && isoDay(license.expiryDate) < todayInManila()) { fail(res, 409, "This license has already expired. Please reject it instead."); return; }

    // Only a PENDING one can be changed, even if two admins click at the same moment.
    const changed = await prisma.driverLicense.updateMany({
      where: { id: license.id, status: "PENDING" },
      data: { status: decision, rejectionReason: decision === "REJECTED" ? reason : null, reviewedById: req.user!.id, reviewedAt: new Date() },
    });
    if (changed.count === 0) { fail(res, 409, "Someone else just reviewed this license."); return; }
    res.json(detail((await loadOne(license.id))!));
  } catch (error) {
    console.error("Could not review license:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not save the decision.");
  }
});
