import { useState } from "react";
import { Button } from "./Button";
import { apiPost } from "../lib/api";
import { useAuth } from "../lib/auth";
import { COUNTRIES } from "../lib/countries";
import { addDays } from "../lib/helpers";
import { licensePhotoProblem, uploadLicensePhoto } from "../lib/licensePhotos";

// The license form. Used in step 2 of registration, and on the "My License" page.
export function LicenseForm({ onDone }: { onDone: () => void }) {
  const { refreshProfile } = useAuth();
  const [origin, setOrigin] = useState<"LOCAL" | "FOREIGN">("LOCAL");
  const [country, setCountry] = useState("");
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [arrival, setArrival] = useState("");
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const foreign = origin === "FOREIGN";

  const pick = (file: File | null, set: (f: File | null) => void) => {
    setError("");
    if (file) {
      const problem = licensePhotoProblem(file);
      if (problem) { setError(problem); set(null); return; }
    }
    set(file);
  };

  const submit = async () => {
    if (busy) return;
    setError("");
    if (!/^[A-Za-z0-9][A-Za-z0-9 -]{3,19}$/.test(number.trim())) { setError("Please enter your license number (4 to 20 letters, numbers, spaces or dashes)."); return; }
    if (foreign && !country) { setError("Please choose the country that issued your license."); return; }
    if (!expiry) { setError("Please enter the expiry date shown on your license."); return; }
    if (expiry < addDays(0)) { setError("This license has already expired. Please use a valid license."); return; }
    if (foreign && !arrival) { setError("Please enter the date you arrived in the Philippines."); return; }
    if (!front) { setError("Please choose a clear photo of the front of your license."); return; }
    if (!consent) { setError("Please tick the box to agree to the privacy notice."); return; }
    setBusy(true);
    try {
      const frontImagePath = await uploadLicensePhoto(front);
      const backImagePath = back ? await uploadLicensePhoto(back) : undefined;
      await apiPost("/api/licenses", {
        licenseNumber: number.trim(),
        origin,
        issuingCountry: foreign ? country : "PH",
        expiryDate: expiry,
        arrivalDate: foreign ? arrival : undefined,
        frontImagePath,
        backImagePath,
        consent: true,
      });
      await refreshProfile();
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit your license. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <div className="license-form">
    <div className="auth-fields">
      <label>License type<select value={origin} onChange={(e) => setOrigin(e.target.value as "LOCAL" | "FOREIGN")}><option value="LOCAL">Philippine driver's license</option><option value="FOREIGN">Foreign driver's license (visitor)</option></select></label>
      {foreign && <label>Issuing country<select value={country} onChange={(e) => setCountry(e.target.value)}><option value="">Choose a country</option>{COUNTRIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>}
      <label>License number<input value={number} onChange={(e) => setNumber(e.target.value)} placeholder={foreign ? "As printed on your license" : "N01-12-123456"} maxLength={20} autoComplete="off" /></label>
      <div className="field-row">
        <label>Expiry date<input type="date" min={addDays(0)} value={expiry} onChange={(e) => setExpiry(e.target.value)} /></label>
        {foreign && <label>Arrival in the Philippines<input type="date" max={addDays(0)} value={arrival} onChange={(e) => setArrival(e.target.value)} /></label>}
      </div>
      <label>Photo of the front (required)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e.target.files?.[0] ?? null, setFront)} /></label>
      <label>Photo of the back (optional)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e.target.files?.[0] ?? null, setBack)} /></label>
      <label className="consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>I agree that Kazuee Car Rentals may use my license details and photos only to verify my identity for rentals. Only authorized staff can see them, and they are stored securely.</span></label>
    </div>
    {foreign && <p className="demo-note">Visitors may drive on a foreign license for up to 90 days after arrival. We check this when you book.</p>}
    <p className="demo-note">Use clear, well-lit photos with nothing covered. Your photos are private.</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    <Button onClick={submit} disabled={busy} icon="arrow">{busy ? "Uploading..." : "Submit license for review"}</Button>
  </div>;
}
