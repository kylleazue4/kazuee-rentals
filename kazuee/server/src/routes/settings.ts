import { Router } from "express";
import { loadSettings, settingsToApi } from "../lib/settings";
import { prisma } from "../lib/prisma";

export const settingsRouter = Router();

// GET /api/settings : the public business details and the delivery rate (anyone may read this)
settingsRouter.get("/", async (_req, res) => {
  try {
    res.json(settingsToApi(await loadSettings()));
  } catch (error) {
    console.error("Could not load settings:", error instanceof Error ? error.message : error);
    res.status(500).json({ error: "Could not load settings." });
  }
});


// Public checkout configuration. QR images are public display assets; writes remain admin-only.
settingsRouter.get("/payment-methods", async (_req, res) => {
  try {
    const keys = ["payment_gcash_url", "payment_maya_url", "payment_gcash_enabled", "payment_maya_enabled", "payment_card_enabled", "payment_in_person_enabled"];
    const rows = await prisma.setting.findMany({ where: { key: { in: keys } } });
    const values: Record<string, string> = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    res.json({
      gcash: { imageUrl: values.payment_gcash_url ?? "", enabled: values.payment_gcash_enabled !== "false" },
      maya: { imageUrl: values.payment_maya_url ?? "", enabled: values.payment_maya_enabled !== "false" },
      cardEnabled: values.payment_card_enabled !== "false",
      inPersonEnabled: values.payment_in_person_enabled !== "false",
    });
  } catch (error) { console.error("Could not load public payment settings:", error); res.status(500).json({ error: "Could not load payment settings." }); }
});
