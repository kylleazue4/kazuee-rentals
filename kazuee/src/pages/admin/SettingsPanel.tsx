import { useEffect, useState } from "react";
import { Button } from "../../components/Button";
import { MapView } from "../../components/MapView";
import { apiGet, apiPut } from "../../lib/api";
import { notify } from "../../lib/helpers";
import { useSettingsState } from "../../lib/settings";
import type { SettingChangeData, SiteSettings } from "../../types";

const LABELS: Record<string, string> = {
  business_name: "Business name",
  office_city: "Office location",
  support_email: "Support email",
  support_phone: "Support phone",
  delivery_rate_per_km: "Delivery rate per km (₱)",
  max_rental_days: "Longest rental (days)",
  office_lat: "Office latitude",
  office_lng: "Office longitude",
  max_delivery_km: "Maximum delivery distance (km)",
};

const toForm = (s: SiteSettings) => ({
  businessName: s.businessName,
  officeCity: s.officeCity,
  supportEmail: s.supportEmail,
  supportPhone: s.supportPhone,
  deliveryRatePerKm: String(s.deliveryRatePerKm),
  maxRentalDays: String(s.maxRentalDays),
  officeLat: String(s.officeLat),
  officeLng: String(s.officeLng),
  maxDeliveryKm: String(s.maxDeliveryKm),
});

export function SettingsPanel() {
  const { settings, reload } = useSettingsState();
  const [form, setForm] = useState(() => toForm(settings));
  const [changes, setChanges] = useState<SettingChangeData[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof form, value: string) => setForm({ ...form, [key]: value });
  const moveOffice = (lng: number, lat: number) => setForm({ ...form, officeLat: lat.toFixed(6), officeLng: lng.toFixed(6) });
  const lat = Number(form.officeLat);
  const lng = Number(form.officeLng);
  const officePin = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : { lat: settings.officeLat, lng: settings.officeLng };

  useEffect(() => { setForm(toForm(settings)); }, [settings]);

  const loadChanges = () => {
    apiGet<SettingChangeData[]>("/api/admin/settings/changes").then(setChanges).catch(() => { /* the form still works */ });
  };
  useEffect(loadChanges, []);

  const save = async () => {
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      await apiPut("/api/admin/settings", { ...form, deliveryRatePerKm: Number(form.deliveryRatePerKm), maxRentalDays: Number(form.maxRentalDays), officeLat: Number(form.officeLat), officeLng: Number(form.officeLng), maxDeliveryKm: Number(form.maxDeliveryKm) });
      reload(); // the footer, About page and booking page pick up the new values
      loadChanges();
      notify("Settings saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the settings.");
    } finally {
      setSaving(false);
    }
  };

  return <>
    <div className="management-head"><div><div className="display-sm">SETTINGS</div><p>Business details used across the website. The delivery rate changes the price of new bookings only.</p></div></div>
    <section className="profile-card">
      <div className="auth-fields profile-form">
        <label>Business name<input value={form.businessName} onChange={(e) => set("businessName", e.target.value)} maxLength={60} /></label>
        <label>Office location<input value={form.officeCity} onChange={(e) => set("officeCity", e.target.value)} maxLength={120} placeholder="Talisay City, Negros Occidental, Philippines" /></label>
        <label>Support email<input type="email" value={form.supportEmail} onChange={(e) => set("supportEmail", e.target.value)} maxLength={120} /></label>
        <label>Support phone<input value={form.supportPhone} onChange={(e) => set("supportPhone", e.target.value)} maxLength={20} /></label>
        <label>Delivery rate per km (₱)<input type="number" min="0" step="0.01" value={form.deliveryRatePerKm} onChange={(e) => set("deliveryRatePerKm", e.target.value)} /></label>
        <label>Longest rental (days)<input type="number" min="1" max="365" step="1" value={form.maxRentalDays} onChange={(e) => set("maxRentalDays", e.target.value)} /></label>
        <label>Maximum delivery distance (km)<input type="number" min="1" max="300" step="0.5" value={form.maxDeliveryKm} onChange={(e) => set("maxDeliveryKm", e.target.value)} /></label>
        <label>Office latitude<input type="number" step="0.000001" value={form.officeLat} onChange={(e) => set("officeLat", e.target.value)} /></label>
        <label>Office longitude<input type="number" step="0.000001" value={form.officeLng} onChange={(e) => set("officeLng", e.target.value)} /></label>
      </div>
      <p className="demo-note">Click the map, or drag the white pin, to set the exact office position. Delivery distances are measured by road from this pin.</p>
      <MapView markers={[{ id: "office", lng: officePin.lng, lat: officePin.lat, color: "#f4f2ec", draggable: true, title: "Office (drag to move)" }]} onMapClick={moveOffice} onMarkerMove={(_, lngValue, latValue) => moveOffice(lngValue, latValue)} fitKey="office" height={320} />
      <p className="demo-note">The first part of the office location (before the first comma) is used as the short city name, for example "Talisay City". Prices are always in Philippine pesos.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="modal-actions"><Button onClick={save} disabled={saving} icon="arrow">{saving ? "Saving..." : "Save settings"}</Button></div>
    </section>

    <section className="table-card"><div className="table-title"><div className="display-sm">RECENT CHANGES</div></div><div className="table-scroll"><table>
      <thead><tr>{["When", "Setting", "Old value", "New value", "Changed by"].map((x) => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{changes.map((c) => <tr key={c.id}>
        <td>{new Date(c.createdAt).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}</td>
        <td><strong>{LABELS[c.key] ?? c.key}</strong></td><td>{c.oldValue ?? "—"}</td><td>{c.newValue}</td><td>{c.changedBy}</td>
      </tr>)}</tbody>
    </table></div>{changes.length === 0 && <div className="record-note">No changes yet.</div>}</section>
  </>;
}
