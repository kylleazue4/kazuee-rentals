import { useEffect, useState } from "react";
import { Button } from "../../components/Button";
import { apiGet, apiPatch } from "../../lib/api";

type LicenseRow = {
  id: string; status: "PENDING" | "APPROVED" | "REJECTED"; origin: "LOCAL" | "FOREIGN";
  issuingCountry: string; maskedNumber: string; expiryDate: string; submittedAt: string;
  customerName: string; customerEmail: string;
};
type LicenseDetail = {
  id: string; status: "PENDING" | "APPROVED" | "REJECTED"; origin: "LOCAL" | "FOREIGN";
  issuingCountry: string; licenseNumber: string; expiryDate: string; arrivalDate: string | null;
  rejectionReason: string | null; submittedAt: string; reviewedAt: string | null; reviewedBy: string | null;
  customer: { name: string; email: string; phone: string | null };
};
type PhotoLinks = { frontUrl: string; backUrl: string | null; expiresIn: number };

const date = (value: string | null) => value ? new Date(value).toLocaleDateString() : "—";
const statusClass = (s: string) => `license-status license-status-${s.toLowerCase()}`;

export function LicenseVerificationPanel() {
  const [status, setStatus] = useState<"PENDING" | "APPROVED" | "REJECTED">("PENDING");
  const [rows, setRows] = useState<LicenseRow[]>([]);
  const [selected, setSelected] = useState<LicenseDetail | null>(null);
  const [photos, setPhotos] = useState<PhotoLinks | null>(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRows = async () => {
    setLoading(true); setError("");
    try { setRows(await apiGet<LicenseRow[]>(`/api/admin/licenses?status=${status}`)); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load applications."); }
    finally { setLoading(false); }
  };
  useEffect(() => { void loadRows(); setSelected(null); setPhotos(null); }, [status]);

  const openReview = async (id: string) => {
    setError(""); setNotice(""); setPhotos(null); setReason("");
    try {
      const detail = await apiGet<LicenseDetail>(`/api/admin/licenses/${id}`);
      setSelected(detail);
      const links = await apiGet<PhotoLinks>(`/api/admin/licenses/${id}/photos`);
      setPhotos(links);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not open this application."); }
  };

  const decide = async (decision: "APPROVED" | "REJECTED") => {
    if (!selected) return;
    if (decision === "REJECTED" && reason.trim().length < 3) { setError("Please enter a rejection reason (at least 3 characters)."); return; }
    setLoading(true); setError("");
    try {
      await apiPatch<LicenseDetail>(`/api/admin/licenses/${selected.id}/review`, {
        decision, ...(decision === "REJECTED" ? { reason: reason.trim() } : {}),
      });
      setNotice(`Application ${decision.toLowerCase()} successfully.`);
      setSelected(null); setPhotos(null); setReason("");
      await loadRows();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save the decision."); }
    finally { setLoading(false); }
  };

  return <section className="license-review">
    <div className="management-head">
      <div><div className="display-sm">DRIVER LICENSE VERIFICATION</div><p>Review submitted documents and record an approval decision.</p></div>
      <Button kind="secondary" onClick={() => void loadRows()}>Refresh list</Button>
    </div>
    <div className="tab-row">
      {(["PENDING", "APPROVED", "REJECTED"] as const).map((s) =>
        <button key={s} className={status === s ? "active" : ""} onClick={() => setStatus(s)}>{s}</button>)}
    </div>
    {error && <div className="record-note license-error">{error}</div>}
    {notice && <div className="record-note license-notice">{notice}</div>}
    <div className="license-review-layout">
      <div className="license-queue">
        <div className="license-panel-title">APPLICATIONS <span>{rows.length}</span></div>
        {loading && <div className="record-note">Loading applications…</div>}
        {!loading && rows.length === 0 && <div className="record-note">No {status.toLowerCase()} applications found.</div>}
        {rows.map((row) => <button className={`license-queue-item ${selected?.id === row.id ? "selected" : ""}`} key={row.id} onClick={() => void openReview(row.id)}>
          <span><strong>{row.customerName}</strong><small>{row.customerEmail}</small><small>{row.maskedNumber} · {row.origin === "LOCAL" ? "Philippine" : row.issuingCountry}</small></span>
          <span className={statusClass(row.status)}>{row.status}</span>
        </button>)}
      </div>
      <div className="license-detail">
        {!selected && <div className="record-note">Select an application to review its details and photos.</div>}
        {selected && <>
          <div className="license-panel-title">APPLICANT DETAILS <span className={statusClass(selected.status)}>{selected.status}</span></div>
          <div className="license-info-grid">
            <div><small>Full name</small><strong>{selected.customer.name}</strong></div>
            <div><small>Email</small><strong>{selected.customer.email}</strong></div>
            <div><small>Phone</small><strong>{selected.customer.phone || "—"}</strong></div>
            <div><small>License number</small><strong>{selected.licenseNumber}</strong></div>
            <div><small>License origin</small><strong>{selected.origin === "LOCAL" ? "Philippine" : `Foreign (${selected.issuingCountry})`}</strong></div>
            <div><small>Expiry date</small><strong>{date(selected.expiryDate)}</strong></div>
            {selected.arrivalDate && <div><small>Arrival date</small><strong>{date(selected.arrivalDate)}</strong></div>}
            <div><small>Submitted</small><strong>{date(selected.submittedAt)}</strong></div>
          </div>
          <div className="license-panel-title">LICENSE PHOTOS <span className="license-expiry">Links expire after 60 seconds</span></div>
          <div className="license-photo-grid">
            <div><strong>Front of license</strong>{photos?.frontUrl ? <a href={photos.frontUrl} target="_blank" rel="noreferrer"><img src={photos.frontUrl} alt="Front of driver's license"/></a> : <div className="license-photo-empty">Generating secure link…</div>}</div>
            <div><strong>Back of license</strong>{photos?.backUrl ? <a href={photos.backUrl} target="_blank" rel="noreferrer"><img src={photos.backUrl} alt="Back of driver's license"/></a> : <div className="license-photo-empty">{photos ? "No back photo provided." : "Generating secure link…"}</div>}</div>
          </div>
          {selected.status === "PENDING" && <div className="license-decision">
            <label htmlFor="license-reason">Rejection reason (required when rejecting)</label>
            <textarea id="license-reason" maxLength={150} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Example: The license photo is blurry. Please upload a clearer image."/>
            <div className="license-decision-actions">
              <Button kind="secondary" disabled={loading} onClick={() => void decide("REJECTED")}>Reject application</Button>
              <Button disabled={loading} onClick={() => void decide("APPROVED")}>Approve license</Button>
            </div>
          </div>}
          {selected.status === "REJECTED" && selected.rejectionReason && <div className="record-note">Rejection reason: {selected.rejectionReason}</div>}
          {selected.reviewedAt && <div className="record-note">Reviewed {date(selected.reviewedAt)} by {selected.reviewedBy || "Administrator"}.</div>}
        </>}
      </div>
    </div>
  </section>;
}
