// Small checks used by the routes. Never trust what the browser sends: every value is checked here.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

// "2026-11-16" -> a Date at midnight UTC, or null if it is not a real calendar day.
export function parseDay(value: unknown): Date | null {
  if (typeof value !== "string" || !DAY.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

// Today's date in the Philippines, as "YYYY-MM-DD".
export const todayInManila = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());

// Rental days, counting both the first and the last day (Nov 16 to Nov 18 = 3 days).
export const dayCount = (start: Date, end: Date) => Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
