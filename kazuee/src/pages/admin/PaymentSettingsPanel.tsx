import { useEffect, useState } from "react";
import { Button } from "../../components/Button";
import { apiGet, apiPut } from "../../lib/api";
import { supabase } from "../../lib/supabase";
import { notify } from "../../lib/helpers";

type PaymentSettings = { gcash: { imageUrl: string; enabled: boolean }; maya: { imageUrl: string; enabled: boolean }; cardEnabled: boolean; inPersonEnabled: boolean };
const defaults: PaymentSettings = { gcash: { imageUrl: "", enabled: true }, maya: { imageUrl: "", enabled: true }, cardEnabled: true, inPersonEnabled: true };

export function PaymentSettingsPanel() {
  const [value, setValue] = useState<PaymentSettings>(defaults);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const load = async () => { setLoading(true); try { setValue(await apiGet<PaymentSettings>("/api/admin/settings/payment-methods")); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "Could not load payment settings."); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, []);
  const save = async (next: PaymentSettings) => { setValue(next); setBusy("Saving"); setError(""); try { const saved = await apiPut<PaymentSettings>("/api/admin/settings/payment-methods", next); setValue(saved); notify("Payment settings saved."); } catch (e) { setError(e instanceof Error ? e.message : "Could not save payment settings."); } finally { setBusy(""); } };
  const upload = async (provider: "gcash" | "maya", file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) { setError("Choose an image file no larger than 5 MB."); return; }
    setBusy(provider); setError("");
    try {
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const path = `${provider}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("payment-qr").upload(path, file, { upsert: false, contentType: file.type, cacheControl: "60" });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("payment-qr").getPublicUrl(path);
      const next = { ...value, [provider]: { ...value[provider], imageUrl: data.publicUrl } };
      const saved = await apiPut<PaymentSettings>("/api/admin/settings/payment-methods", next);
      setValue(saved); notify(`${provider === "gcash" ? "GCash" : "Maya"} QR image updated.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not upload the QR image. Check the Supabase Storage setup."); }
    finally { setBusy(""); }
  };
  const toggle = (key: "gcash" | "maya" | "cardEnabled" | "inPersonEnabled") => {
    const next = key === "gcash" || key === "maya" ? { ...value, [key]: { ...value[key], enabled: !value[key].enabled } } : { ...value, [key]: !value[key] };
    void save(next);
  };
  if (loading) return <div className="record-note">Loading payment settings...</div>;
  return <>
    <div className="management-head"><div><div className="display-sm">PAYMENT SETTINGS</div><p>Manage the QR images and payment options shown to customers at checkout. Changes take effect without a website redeployment.</p></div></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {(["gcash", "maya"] as const).map((provider) => { const item = value[provider]; const label = provider === "gcash" ? "GCash" : "Maya"; return <section className="profile-card" key={provider} style={{ marginBottom: 18 }}>
      <div className="display-sm">{label} QR CODE</div><p className="demo-note">Upload the latest official QR image. Customers will see this image on the booking checkout page.</p>
      {item.imageUrl ? <img src={item.imageUrl} alt={`${label} payment QR preview`} style={{ display: "block", width: 220, maxWidth: "100%", aspectRatio: "1", objectFit: "contain", background: "#fff", padding: 10, margin: "16px 0" }} /> : <div className="record-note">No QR image uploaded yet.</div>}
      <div className="modal-actions"><label className="button" style={{ display: "inline-flex", alignItems: "center", cursor: busy ? "wait" : "pointer" }}>{busy === provider ? "Uploading..." : `Upload ${label} QR`}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={!!busy} onChange={(e) => { void upload(provider, e.target.files?.[0]); e.currentTarget.value = ""; }} style={{ display: "none" }} /></label><Button kind="secondary" disabled={!!busy} onClick={() => toggle(provider)}>{item.enabled ? "Disable" : "Enable"} at checkout</Button></div>
      <small className="demo-note">{item.enabled ? "Enabled at checkout" : "Hidden from checkout"}</small>
    </section>; })}
    <section className="profile-card"><div className="display-sm">OTHER PAYMENT OPTIONS</div><div className="auth-fields profile-form">
      <label>Credit / debit card<select value={String(value.cardEnabled)} onChange={(e) => void save({ ...value, cardEnabled: e.target.value === "true" })}><option value="true">Enabled</option><option value="false">Disabled</option></select></label>
      <label>Pay in person<select value={String(value.inPersonEnabled)} onChange={(e) => void save({ ...value, inPersonEnabled: e.target.value === "true" })}><option value="true">Enabled</option><option value="false">Disabled</option></select></label>
    </div><p className="demo-note">Online payment remains simulated. No payment gateway or transaction processing is connected.</p></section>
    {busy === "Saving" && <p className="demo-note">Saving changes...</p>}
  </>;
}
