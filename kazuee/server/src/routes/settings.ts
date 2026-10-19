import { Router } from "express";
import { loadSettings, settingsToApi } from "../lib/settings";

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
