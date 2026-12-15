import type { Go, LicenseSummary } from "../types";

// A slim bar that tells a customer where their driver's license stands. Shows nothing once it is approved.
export function LicenseBanner({ go, license }: { go: Go; license: LicenseSummary | null }) {
  let text: string;
  let action: string;
  if (!license) { text = "Add your driver's license to start renting."; action = "Add license"; }
  else if (license.status === "PENDING") { text = "Your driver's license is being reviewed. You can book as soon as it is approved."; action = "View status"; }
  else if (license.status === "REJECTED") { text = `Your driver's license was not approved${license.rejectionReason ? `: ${license.rejectionReason}` : ""}.`; action = "Submit again"; }
  else if (license.expired) { text = "Your driver's license has expired."; action = "Submit a new one"; }
  else return null;
  return <div className="license-banner" role="status"><span>{text}</span><button onClick={() => go("license")}>{action}</button></div>;
}
