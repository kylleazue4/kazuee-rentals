import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { Pool } from "pg";
import { adminRouter } from "./routes/admin";
import { deliveryRouter } from "./routes/delivery";
import { licensesRouter } from "./routes/licenses";
import { meRouter } from "./routes/me";
import { settingsRouter } from "./routes/settings";
import { bookingsRouter } from "./routes/bookings";
import { vehiclesRouter } from "./routes/vehicles";

const port = Number(process.env.PORT ?? 3001);
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl || databaseUrl.startsWith("paste-your")) {
  console.error("DATABASE_URL is missing. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

// TEMPORARY (development only): certificate checking is relaxed so the connection works on your PC.
// Before going live (Phase 7) we will switch this to full verification using Supabase's certificate.
const pool = new Pool({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false }, max: 5 });
pool.on("error", (error) => console.error("Database connection problem:", error.message));

const app = express();
app.set("trust proxy", 1);

// Standard security headers.
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

// Only our own website may call this server.
app.use(cors({ origin: process.env.WEBSITE_ORIGIN ?? "http://localhost:8443" }));
app.use(express.json({ limit: "100kb" }));

// Limits how often one visitor can call the server (slows down guessing and abuse).
// When the server goes online behind a host, "trust proxy" must be set too (Phase 7).
const limitOptions = { windowMs: 15 * 60 * 1000, standardHeaders: "draft-7" as const, legacyHeaders: false };
const readLimiter = rateLimit({ ...limitOptions, limit: 1000, message: { error: "Too many requests. Please try again in a few minutes." } });
const writeLimiter = rateLimit({ ...limitOptions, limit: 100, skip: (req) => req.path === "/admin/tracking/location", message: { error: "Too many changes in a short time. Please try again in a few minutes." } });
// GPS sends frequent small updates, so it has its own bounded limit instead of the normal form-write limit.
const trackingLocationLimiter = rateLimit({ ...limitOptions, limit: 400, message: { error: "Too many GPS updates. Please wait a few minutes before trying again." } });
app.use("/api", readLimiter);
app.use("/api", (req, res, next) => (["GET", "HEAD", "OPTIONS"].includes(req.method) ? next() : writeLimiter(req, res, next)));

// Who am I?
app.use("/api/me", meRouter);

// Driver's license submission (customers)
app.use("/api/licenses", licensesRouter);

// Public business details and delivery rate
app.use("/api/settings", settingsRouter);

// Cars
app.use("/api/vehicles", vehiclesRouter);
// Bookings
app.use("/api/bookings", bookingsRouter);

// Delivery price preview (uses the map service)
app.use("/api/delivery", deliveryRouter);

// Admin (login + ADMIN role required)
app.use("/api/admin/tracking/location", trackingLocationLimiter);
app.use("/api/admin", adminRouter);

// 1. Is the server running?
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// 2. Can the server reach the database?
app.get("/api/health/db", async (_req, res) => {
  try {
    const result = await pool.query("select now() as time");
    res.json({ database: "connected", time: result.rows[0].time });
  } catch (error) {
    console.error("Database check failed:", error instanceof Error ? error.message : error);
    res.status(500).json({ database: "unreachable" });
  }
});

app.listen(port, () => {
  console.log(`Kazuee server running at http://localhost:${port}`);
});
