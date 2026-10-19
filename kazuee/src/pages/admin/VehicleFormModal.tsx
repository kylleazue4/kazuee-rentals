import { useEffect, useState } from "react";
import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { apiPost, apiPut } from "../../lib/api";
import { photoProblem, uploadVehiclePhoto } from "../../lib/vehiclePhotos";
import type { Vehicle } from "../../types";

export function VehicleFormModal({ vehicle, onClose, onSaved }: { vehicle: Vehicle | null; onClose: () => void; onSaved: () => void }) {
  const [brand, setBrand] = useState(vehicle?.brand ?? "");
  const [model, setModel] = useState(vehicle?.model ?? "");
  const [type, setType] = useState(vehicle?.type ?? "");
  const [year, setYear] = useState(String(vehicle?.year ?? new Date().getFullYear()));
  const [color, setColor] = useState(vehicle?.color ?? "");
  const [plate, setPlate] = useState(vehicle?.plate ?? "");
  const [rate, setRate] = useState(vehicle ? String(vehicle.rate) : "");
  const [description, setDescription] = useState(vehicle?.description ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Show the chosen photo before saving, and tidy up the temporary preview afterwards.
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const choosePhoto = (chosen: File | null) => {
    setError("");
    if (chosen) {
      const problem = photoProblem(chosen);
      if (problem) { setError(problem); setFile(null); return; }
    }
    setFile(chosen);
  };

  const save = async () => {
    if (saving) return;
    setError("");
    if (![brand, model, type, color, plate].every((v) => v.trim())) { setError("Please fill in the brand, model, type, color and plate number."); return; }
    if (!Number.isInteger(Number(year))) { setError("Please enter a valid year."); return; }
    if (!(Number(rate) > 0)) { setError("Please enter a daily rate above zero."); return; }
    if (!vehicle && !file) { setError("Please choose a photo of the car."); return; }
    setSaving(true);
    try {
      const imageUrl = file ? await uploadVehiclePhoto(file) : undefined;
      const body = { brand, model, type, year: Number(year), color, plate, rate: Number(rate), description, ...(imageUrl ? { imageUrl } : {}) };
      if (vehicle) await apiPut(`/api/admin/vehicles/${vehicle.id}`, body);
      else await apiPost("/api/admin/vehicles", body);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the car.");
    } finally {
      setSaving(false);
    }
  };

  const shownPhoto = preview ?? vehicle?.image ?? null;

  return <div className="modal-backdrop" role="dialog" aria-modal="true"><div className="login-required-modal vehicle-modal">
    <button className="modal-close" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
    <div className="eyebrow">{vehicle ? vehicle.code : "New vehicle"}</div>
    <div className="display-sm">{vehicle ? "EDIT VEHICLE" : "ADD VEHICLE"}</div>
    <div className="auth-fields vehicle-form-grid">
      <label>Brand<input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Lamborghini" maxLength={40} /></label>
      <label>Model<input value={model} onChange={(e) => setModel(e.target.value)} placeholder="Huracán EVO" maxLength={60} /></label>
      <label>Type<input list="vehicle-types" value={type} onChange={(e) => setType(e.target.value)} placeholder="Supercar" maxLength={40} /></label>
      <datalist id="vehicle-types"><option value="Supercar" /><option value="Sports Car" /><option value="Luxury Sports Car" /><option value="Luxury Car" /><option value="SUV" /><option value="Sedan" /></datalist>
      <label>Year<input type="number" value={year} onChange={(e) => setYear(e.target.value)} min={1990} /></label>
      <label>Color<input value={color} onChange={(e) => setColor(e.target.value)} placeholder="Black" maxLength={30} /></label>
      <label>Plate number<input value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="KZR 2401" maxLength={20} /></label>
      <label>Daily rate (₱)<input type="number" value={rate} onChange={(e) => setRate(e.target.value)} min={0} step="0.01" placeholder="35000" /></label>
      <label className="full">Description (optional)<textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} placeholder="A short description shown on the car's page." /></label>
      <label className="full">Photo {vehicle ? "(leave empty to keep the current one)" : ""}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => choosePhoto(e.target.files?.[0] ?? null)} /></label>
      {shownPhoto && <img className="photo-preview full" src={shownPhoto} alt="Selected car" />}
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions"><Button onClick={save} disabled={saving} icon="arrow">{saving ? "Saving..." : vehicle ? "Save changes" : "Add vehicle"}</Button><Button kind="ghost" onClick={onClose}>Cancel</Button></div>
  </div></div>;
}
