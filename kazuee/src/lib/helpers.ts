// Small helper functions. The delivery-fee rule here is a placeholder (Phase 4/5).
export const peso = (n: number) => `₱${n.toLocaleString()}`;

export const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export const parseDay = (value: string) => new Date(`${value}T00:00:00`);

export const dayCount = (start: string, end: string) => { const n = Math.round((parseDay(end).getTime() - parseDay(start).getTime()) / 86400000) + 1; return Number.isFinite(n) && n > 0 ? n : 0; };

export const fmtRange = (start: string, end: string) => {
  const a = parseDay(start), b = parseDay(end);
  const month = (d: Date) => d.toLocaleDateString("en-US", { month: "short" });
  const day = (d: Date) => String(d.getDate()).padStart(2, "0");
  return a.getMonth() === b.getMonth() ? `${month(a)} ${day(a)}–${day(b)}` : `${month(a)} ${day(a)} – ${month(b)} ${day(b)}`;
};


export const notify = (message: string) => window.dispatchEvent(new CustomEvent("kz-toast", { detail: message }));

// "just now", "5 min", "3 hrs", "2 days"
export const timeAgo = (iso: string) => {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hr" : "hrs"}`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"}`;
};

// "Juan Dela Cruz" -> "JD"
export const initials = (name?: string | null) =>
  (name ?? "").split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0].toUpperCase()).join("") || "?";
