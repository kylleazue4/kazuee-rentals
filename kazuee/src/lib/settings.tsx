import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { apiGet } from "./api";
import type { SiteSettings } from "../types";

// Shown until the server answers (and kept if the server cannot be reached). Matches the server's defaults.
export const DEFAULT_SETTINGS: SiteSettings = {
  businessName: "Kazuee Car Rentals",
  officeCity: "Talisay City, Negros Occidental, Philippines",
  supportEmail: "KazueeRentals@gmail.com",
  supportPhone: "+63 917 123 4567",
  deliveryRatePerKm: 500,
  maxRentalDays: 60,
  officeLat: 10.7333,
  officeLng: 122.9667,
  maxDeliveryKm: 60,
};

type SettingsState = { settings: SiteSettings; reload: () => void };
const SettingsContext = createContext<SettingsState>({ settings: DEFAULT_SETTINGS, reload: () => {} });

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    apiGet<SiteSettings>("/api/settings")
      .then((data) => { if (!cancelled) setSettings(data); })
      .catch(() => { /* keep the defaults */ });
    return () => { cancelled = true; };
  }, [attempt]);

  return <SettingsContext.Provider value={{ settings, reload: () => setAttempt((n) => n + 1) }}>{children}</SettingsContext.Provider>;
}

export const useSettingsState = () => useContext(SettingsContext);
export const useSettings = () => useContext(SettingsContext).settings;

const parts = (s: SiteSettings) => s.officeCity.split(",").map((p) => p.trim()).filter(Boolean);
export const shortCity = (s: SiteSettings) => parts(s)[0] ?? s.officeCity;                 // "Talisay City"
export const shortAddress = (s: SiteSettings) => parts(s).slice(0, 2).join(", ");           // "Talisay City, Negros Occidental"
export const addressLines = (s: SiteSettings) => parts(s);                                  // one line per part
export const pickupLabel = (s: SiteSettings) => `${s.businessName}, ${shortCity(s)}`;       // "Kazuee Car Rentals, Talisay City"
