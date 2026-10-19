import { prisma } from "./prisma";

// Used for any setting that is missing in the database.
export const DEFAULT_SETTINGS = {
  business_name: "Kazuee Car Rentals",
  office_city: "Talisay City, Negros Occidental, Philippines",
  support_email: "KazueeRentals@gmail.com",
  support_phone: "+63 917 123 4567",
  delivery_rate_per_km: "500",
  max_rental_days: "60",
  office_lat: "10.7333",
  office_lng: "122.9667",
  max_delivery_km: "60",
} as const;

export type SettingKey = keyof typeof DEFAULT_SETTINGS;
export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as SettingKey[];
export type Settings = Record<SettingKey, string>;

export async function loadSettings(): Promise<Settings> {
  const rows = await prisma.setting.findMany({ where: { key: { in: SETTING_KEYS } } });
  const settings: Settings = { ...DEFAULT_SETTINGS };
  for (const row of rows) settings[row.key as SettingKey] = row.value;
  return settings;
}

// The shape the website expects. Nothing private is in here.
export const settingsToApi = (s: Settings) => ({
  businessName: s.business_name,
  officeCity: s.office_city,
  supportEmail: s.support_email,
  supportPhone: s.support_phone,
  deliveryRatePerKm: Number(s.delivery_rate_per_km),
  maxRentalDays: Number(s.max_rental_days),
  officeLat: Number(s.office_lat),
  officeLng: Number(s.office_lng),
  maxDeliveryKm: Number(s.max_delivery_km),
});
