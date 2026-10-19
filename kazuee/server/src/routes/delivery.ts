import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireUser } from "../lib/auth";
import { DeliveryError, quoteDelivery } from "../lib/delivery";

export const deliveryRouter = Router();
deliveryRouter.use(requireUser);

// Every quote can use a map-service credit, so one visitor may only ask a limited number of times.
const quoteLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many delivery quotes. Please wait a few minutes and try again." },
});

// POST /api/delivery/quote   body: { "lat": 10.69, "lng": 122.96 }
// A PREVIEW only. The booking route works everything out again, so a quote can never be forged.
deliveryRouter.post("/quote", quoteLimiter, async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    res.json(await quoteDelivery(body.lat, body.lng));
  } catch (error) {
    if (error instanceof DeliveryError) { res.status(error.status).json({ error: error.message }); return; }
    console.error("Could not quote delivery:", error instanceof Error ? error.message : error);
    res.status(500).json({ error: "Could not work out the delivery price." });
  }
});
