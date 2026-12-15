import { Router, type Response } from "express";
import { prisma } from "../lib/prisma";
import { PROVINCE } from "../lib/geo";
import { DEFAULT_SETTINGS, SETTING_KEYS, loadSettings, settingsToApi, type Settings } from "../lib/settings";

// Mounted under /api/admin/settings, so it is already admin-only (see routes/admin.ts).
export const adminSettingsRouter = Router();

const fail = (res: Response, status: number, error: string) => { res.status(status).json({ error }); };

// Never trust the browser: every value is checked here.
function parse(body: Record<string, unknown>): { values: Settings } | { error: string } {
  const clean = (value: unknown) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");
  const businessName = clean(body.businessName);
  const officeCity = clean(body.officeCity);
  const supportEmail = clean(body.supportEmail).toLowerCase();
  const supportPhone = clean(body.supportPhone);

  if (!businessName) return { error: "Please enter the business name." };
  if (businessName.length > 60) return { error: "The business name must be at most 60 characters." };
  if (!officeCity) return { error: "Please enter the office location." };
  if (officeCity.length > 120) return { error: "The office location must be at most 120 characters." };
  if (!/^\S+@\S+\.\S+$/.test(supportEmail) || supportEmail.length > 120) return { error: "Please enter a valid support email address." };
  if (!/^[+()\d\s-]{7,20}$/.test(supportPhone) || supportPhone.replace(/\D/g, "").length < 7) return { error: "Please enter a valid support phone number." };

  const rate = typeof body.deliveryRatePerKm === "number" ? body.deliveryRatePerKm : Number(body.deliveryRatePerKm);
  if (!Number.isFinite(rate) || rate <= 0 || rate > 10000) return { error: "The delivery rate must be more than 0 and at most 10,000 pesos per km." };
  if (Math.abs(rate * 100 - Math.round(rate * 100)) > 1e-6) return { error: "The delivery rate can have at most 2 decimal places." };

  const maxDays = typeof body.maxRentalDays === "number" ? body.maxRentalDays : Number(body.maxRentalDays);
  if (!Number.isInteger(maxDays) || maxDays < 1 || maxDays > 365) return { error: "The longest rental must be a whole number from 1 to 365 days." };

  const officeLat = typeof body.officeLat === "number" ? body.officeLat : Number(body.officeLat);
  const officeLng = typeof body.officeLng === "number" ? body.officeLng : Number(body.officeLng);
  if (!Number.isFinite(officeLat) || !Number.isFinite(officeLng) || officeLat < PROVINCE.minLat || officeLat > PROVINCE.maxLat || officeLng < PROVINCE.minLng || officeLng > PROVINCE.maxLng) {
    return { error: "The office position must be inside Negros Occidental. Click the map to place the office pin." };
  }
  const maxKm = typeof body.maxDeliveryKm === "number" ? body.maxDeliveryKm : Number(body.maxDeliveryKm);
  if (!Number.isFinite(maxKm) || maxKm <= 0 || maxKm > 300) return { error: "The maximum delivery distance must be more than 0 and at most 300 km." };
  if (Math.abs(maxKm * 100 - Math.round(maxKm * 100)) > 1e-6) return { error: "The maximum delivery distance can have at most 2 decimal places." };

  return {
    values: {
      business_name: businessName,
      office_city: officeCity,
      support_email: supportEmail,
      support_phone: supportPhone,
      delivery_rate_per_km: String(rate),
      max_rental_days: String(maxDays),
      office_lat: String(Math.round(officeLat * 1e6) / 1e6),
      office_lng: String(Math.round(officeLng * 1e6) / 1e6),
      max_delivery_km: String(maxKm),
    },
  };
}

// PUT /api/admin/settings : save the settings. Each change is also written to the change log.
adminSettingsRouter.put("/", async (req, res) => {
  try {
    const parsed = parse((req.body ?? {}) as Record<string, unknown>);
    if ("error" in parsed) { fail(res, 400, parsed.error); return; }

    const current = await loadSettings();
    const changed = SETTING_KEYS.filter((key) => parsed.values[key] !== current[key]);
    if (changed.length > 0) {
      // Saving the new values and writing the log happen together, or not at all.
      await prisma.$transaction(
        changed.flatMap((key) => [
          prisma.setting.upsert({ where: { key }, update: { value: parsed.values[key] }, create: { key, value: parsed.values[key] } }),
          prisma.settingChange.create({ data: { key, oldValue: current[key] ?? DEFAULT_SETTINGS[key], newValue: parsed.values[key], changedBy: req.user!.id } }),
        ]),
      );
    }
    res.json(settingsToApi(await loadSettings()));
  } catch (error) {
    console.error("Could not save settings:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not save the settings.");
  }
});

// GET /api/admin/settings/changes : the 20 most recent changes
adminSettingsRouter.get("/changes", async (_req, res) => {
  try {
    const rows = await prisma.settingChange.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { user: { select: { fullName: true } } },
    });
    res.json(rows.map((r) => ({
      id: r.id,
      key: r.key,
      oldValue: r.oldValue,
      newValue: r.newValue,
      changedBy: r.user?.fullName ?? "Unknown",
      createdAt: r.createdAt.toISOString(),
    })));
  } catch (error) {
    console.error("Could not load setting changes:", error instanceof Error ? error.message : error);
    fail(res, 500, "Could not load the change history.");
  }
});


// Payment method configuration (QR images are stored in Supabase Storage; only URLs and toggles live here).
const PAYMENT_KEYS = ["payment_gcash_url", "payment_maya_url", "payment_gcash_enabled", "payment_maya_enabled", "payment_card_enabled", "payment_in_person_enabled"] as const;
const PAYMENT_DEFAULTS: Record<(typeof PAYMENT_KEYS)[number], string> = {
  payment_gcash_url: "", payment_maya_url: "", payment_gcash_enabled: "true", payment_maya_enabled: "true", payment_card_enabled: "true", payment_in_person_enabled: "true",
};
async function readPaymentMethods() {
  const rows = await prisma.setting.findMany({ where: { key: { in: [...PAYMENT_KEYS] } } });
  const values = { ...PAYMENT_DEFAULTS };
  for (const row of rows) if (PAYMENT_KEYS.includes(row.key as typeof PAYMENT_KEYS[number])) values[row.key as typeof PAYMENT_KEYS[number]] = row.value;
  return {
    gcash: { imageUrl: values.payment_gcash_url, enabled: values.payment_gcash_enabled === "true" },
    maya: { imageUrl: values.payment_maya_url, enabled: values.payment_maya_enabled === "true" },
    cardEnabled: values.payment_card_enabled === "true",
    inPersonEnabled: values.payment_in_person_enabled === "true",
  };
}
adminSettingsRouter.get("/payment-methods", async (_req, res) => {
  try { res.json(await readPaymentMethods()); }
  catch (error) { console.error("Could not load payment settings:", error); fail(res, 500, "Could not load payment settings."); }
});
adminSettingsRouter.put("/payment-methods", async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const gcash = body.gcash as Record<string, unknown> | undefined;
    const maya = body.maya as Record<string, unknown> | undefined;
    const url = (v: unknown) => typeof v === "string" && v.length <= 2048 && (v === "" || (v.startsWith("https://") && v.includes("/storage/v1/object/public/payment-qr/")));
    if (!url(gcash?.imageUrl) || !url(maya?.imageUrl) || typeof gcash?.enabled !== "boolean" || typeof maya?.enabled !== "boolean" || typeof body.cardEnabled !== "boolean" || typeof body.inPersonEnabled !== "boolean") {
      fail(res, 400, "Invalid payment settings. Please use valid Supabase payment QR image URLs and enabled switches."); return;
    }
    const values: Record<string, string> = {
      payment_gcash_url: String(gcash?.imageUrl ?? ""), payment_maya_url: String(maya?.imageUrl ?? ""),
      payment_gcash_enabled: String(gcash!.enabled), payment_maya_enabled: String(maya!.enabled),
      payment_card_enabled: String(body.cardEnabled), payment_in_person_enabled: String(body.inPersonEnabled),
    };
    await prisma.$transaction(Object.entries(values).map(([key, value]) => prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } })));
    res.json(await readPaymentMethods());
  } catch (error) { console.error("Could not save payment settings:", error); fail(res, 500, "Could not save payment settings."); }
});
