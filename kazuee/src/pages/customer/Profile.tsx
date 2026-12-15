import { useState } from "react";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { useAuth } from "../../lib/auth";
import { initials, notify } from "../../lib/helpers";

export function Profile() {
  const { profile, sendReset, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  if (!profile) return null;

  const [firstName, ...rest] = profile.fullName.split(" ");
  const license = profile.license;
  const licenseText = !license ? "Not submitted yet" : license.status === "APPROVED" ? (license.expired ? "Expired" : `Approved · valid until ${license.expiryDate}`) : license.status === "PENDING" ? "Under review" : "Not approved";
  const registered = new Date(profile.createdAt).toLocaleDateString("en-US", { month: "long", day: "2-digit", year: "numeric" });

  const startEditing = () => {
    setFullName(profile.fullName);
    setPhone(profile.phone ?? "");
    setAddress(profile.address ?? "");
    setError("");
    setEditing(true);
  };

  const save = async () => {
    if (saving) return;
    setError("");
    if (!fullName.trim()) { setError("Please enter your name."); return; }
    setSaving(true);
    try {
      await updateProfile({ fullName, phone, address });
      notify("Your profile has been updated.");
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    try {
      await sendReset(profile.email);
      notify(`We sent a password reset link to ${profile.email}.`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not send the reset link.");
    }
  };

  return <section className="profile-card"><div className="profile-top"><div className="profile-avatar">{initials(profile.fullName)}</div><div><div className="display-sm">{profile.fullName.toUpperCase()}</div><Badge>ACTIVE</Badge></div>{!editing && <Button kind="secondary" onClick={startEditing}>Edit profile</Button>}</div>
    {editing ? <>
      <div className="auth-fields profile-form">
        <label className="full">Full name<input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={100} autoComplete="name" /></label>
        <label>Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+63 917 123 4567" maxLength={20} autoComplete="tel" /></label>
        <label>Email<input value={profile.email} disabled /></label>
        <label className="full">Address<input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={200} autoComplete="street-address" /></label>
      </div>
      <p className="demo-note">Your email address cannot be changed here. Please contact Kazuee if you need to change it.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="modal-actions"><Button onClick={save} disabled={saving} icon="arrow">{saving ? "Saving..." : "Save changes"}</Button><Button kind="ghost" onClick={() => setEditing(false)}>Cancel</Button></div>
    </> : <>
      <div className="profile-fields">{[["First name", firstName], ["Last name", rest.join(" ") || "—"], ["Email", profile.email], ["Phone", profile.phone || "—"], ["Address", profile.address || "—"], ["Registration date", registered], ["Driver's license", licenseText]].map((x) => <div key={x[0]}><small>{x[0]}</small><strong>{x[1]}</strong></div>)}</div>
      <Button kind="secondary" onClick={changePassword}>Change password</Button>
    </>}
  </section>;
}
