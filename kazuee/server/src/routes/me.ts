import { Router, type Response } from "express";
import { requireUser, type AuthUser } from "../lib/auth";
import { prisma } from "../lib/prisma";
import { licenseSummary } from "../lib/license";

export const meRouter = Router();

const fail = (res: Response, status: number, error: string) => { res.status(status).json({ error }); };

const toMe = (u: AuthUser) => ({
  id: u.id,
  email: u.email,
  fullName: u.fullName,
  phone: u.phone,
  address: u.address,
  city: u.city,
  role: u.role,
  createdAt: u.createdAt.toISOString(),
});

// GET /api/me : who is logged in, and are they a customer or an admin?
// The answer also includes the customer's license status, so the website can show "pending", "approved" or "rejected".
const fullMe = async (u: AuthUser) => ({ ...toMe(u), license: await licenseSummary(u.id) });

meRouter.get("/", requireUser, async (req, res) => {
  try {
    res.json(await fullMe(req.user!));
  } catch (error) {
    console.error("Could not load profile:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not load your profile.");
  }
});

// PUT /api/me : change your OWN name, phone and address.
// Only these three fields are ever read from the request. Email, role and everything else are ignored,
// so nobody can promote themselves or edit another person by sending extra data.
meRouter.put("/", requireUser, async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const clean = (value: unknown) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");
    const fullName = clean(body.fullName);
    const phone = clean(body.phone);
    const address = clean(body.address);

    if (!fullName) { fail(res, 400, "Please enter your name."); return; }
    if (fullName.length > 100) { fail(res, 400, "Your name must be at most 100 characters."); return; }
    if (phone && (!/^[+()\d\s-]{7,20}$/.test(phone) || phone.replace(/\D/g, "").length < 7)) {
      fail(res, 400, "Please enter a valid phone number, for example +63 917 123 4567.");
      return;
    }
    if (address.length > 200) { fail(res, 400, "Your address must be at most 200 characters."); return; }

    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: { fullName, phone: phone || null, address: address || null },
    });
    res.json(await fullMe(updated));
  } catch (error) {
    console.error("Could not update profile:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not save your profile.");
  }
});
