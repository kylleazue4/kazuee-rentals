import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { LicenseForm } from "../components/LicenseForm";
import { useAuth } from "../lib/auth";
import { notify } from "../lib/helpers";
import type { Go } from "../types";

// "My Driver's License": shows where the license stands, and the form when a (new) submission is needed.
export function LicensePage({ go, authenticated, onLogout }: { go: Go; authenticated: boolean; onLogout: () => void }) {
  const { profile } = useAuth();

  if (!authenticated || !profile) {
    return <div><Header go={go} dark={false} authenticated={false} onLogout={onLogout} /><main className="access-denied"><div className="eyebrow">Customer access</div><div className="display-sm">LOGIN REQUIRED</div><p>Please sign in to submit or check your driver's license.</p><div className="confirmation-actions"><Button onClick={() => go("login")} icon="arrow">Login</Button><Button kind="secondary" onClick={() => go("register")}>Create account</Button></div></main></div>;
  }

  const license = profile.license;
  const needsForm = !license || license.status === "REJECTED" || (license.status === "APPROVED" && license.expired);
  const submitted = license ? new Date(license.submittedAt).toLocaleDateString("en-US", { month: "long", day: "2-digit", year: "numeric" }) : "";

  return <div><Header go={go} dark={false} authenticated onLogout={onLogout} /><main className="self-service">
    <div className="self-hero"><div className="eyebrow">{profile.fullName} · Customer account</div><div className="display-md">MY DRIVER'S LICENSE</div><p>We check every renter's license before a rental is approved.</p></div>

    {profile.role === "ADMIN" && <div className="record-note">Staff accounts do not need a driver's license.</div>}

    {profile.role !== "ADMIN" && license && <section className="profile-card">
      <div className="profile-top"><div><div className="display-sm">LICENSE STATUS</div><Badge>{license.status}</Badge></div></div>
      <div className="profile-fields">{[["License number", license.maskedNumber], ["Type", license.origin === "LOCAL" ? "Philippine license" : "Foreign license"], ["Expiry date", license.expiryDate], ["Submitted", submitted]].map((x) => <div key={x[0]}><small>{x[0]}</small><strong>{x[1]}</strong></div>)}</div>
      {license.status === "PENDING" && <p className="demo-note">An administrator is reviewing your license. You can book a car as soon as it is approved.</p>}
      {license.status === "APPROVED" && !license.expired && <p className="demo-note">Your license is approved. It must be valid through the last day of your rental.</p>}
      {license.status === "APPROVED" && license.expired && <p className="form-error">This license has expired. Please submit a new one below.</p>}
      {license.status === "REJECTED" && <p className="form-error">Not approved{license.rejectionReason ? `: ${license.rejectionReason}` : ""}. Please submit a new photo below.</p>}
    </section>}

    {profile.role !== "ADMIN" && needsForm && <section className="profile-card">
      <div className="display-sm">{license ? "SUBMIT A NEW LICENSE" : "SUBMIT YOUR LICENSE"}</div>
      <LicenseForm onDone={() => notify("License submitted. An administrator will review it soon.")} />
    </section>}
  </main><Footer go={go} /></div>;
}
