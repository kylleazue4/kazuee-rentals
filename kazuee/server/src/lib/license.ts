import { prisma } from "./prisma";
import { todayInManila } from "./validate";

const DAY_MS = 86_400_000;
export const FOREIGN_VALID_DAYS = 90; // a visitor's foreign license: 90 days from arrival (the admin confirms the rule with the LTO)

const niceDate = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

// "N01-12-123456" -> "••••3456". Full numbers are shown only on the admin's review screen.
export const maskLicenseNumber = (number: string) => (number.length > 4 ? `••••${number.slice(-4)}` : "••••");

// What the customer sees about their own latest submission (or null if they never submitted one).
export async function licenseSummary(userId: string) {
  const l = await prisma.driverLicense.findFirst({ where: { userId }, orderBy: { submittedAt: "desc" } });
  if (!l) return null;
  const expiry = l.expiryDate.toISOString().slice(0, 10);
  return {
    id: l.id,
    status: l.status,
    origin: l.origin,
    maskedNumber: maskLicenseNumber(l.licenseNumber),
    expiryDate: expiry,
    expired: expiry < todayInManila(),
    rejectionReason: l.status === "REJECTED" ? l.rejectionReason : null,
    submittedAt: l.submittedAt.toISOString(),
  };
}

// The booking rule. Returns a message if this customer may NOT rent for these dates, or null if it is fine:
//   - they need an APPROVED license,
//   - valid through the LAST rental day,
//   - and, for a foreign license, the rental must end within 90 days of arrival.
// Staff (ADMIN) accounts are not renters, so the rule does not apply to them.
export async function licenseProblemFor(user: { id: string; role: string }, rentalEnd: Date): Promise<string | null> {
  if (user.role === "ADMIN") return null;

  const licenses = await prisma.driverLicense.findMany({ where: { userId: user.id }, orderBy: { submittedAt: "desc" } });
  const approved = licenses.filter((l) => l.status === "APPROVED");

  const problemWith = (l: (typeof licenses)[number]): string | null => {
    if (l.expiryDate < rentalEnd) return `Your driver's license expires on ${niceDate(l.expiryDate)}, before your rental ends. Please submit a renewed license.`;
    if (l.origin === "FOREIGN" && l.arrivalDate) {
      const lastDay = new Date(l.arrivalDate.getTime() + FOREIGN_VALID_DAYS * DAY_MS);
      if (lastDay < rentalEnd) return `A foreign license can be used for ${FOREIGN_VALID_DAYS} days after you arrive, which is until ${niceDate(lastDay)}. That is before your rental ends.`;
    }
    return null;
  };

  if (approved.length > 0) {
    const problems = approved.map(problemWith);
    return problems.some((p) => p === null) ? null : problems[0];
  }

  const latest = licenses[0];
  if (!latest) return "Please submit your driver's license before booking. You can add it from your profile.";
  if (latest.status === "PENDING") return "Your driver's license is still being reviewed. You can book as soon as it is approved.";
  return `Your driver's license was not approved${latest.rejectionReason ? `: ${latest.rejectionReason}` : ""}. Please submit a new photo.`;
}
