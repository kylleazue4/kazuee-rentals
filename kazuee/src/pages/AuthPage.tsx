import { useState } from "react";
import { Button } from "../components/Button";
import { Icon } from "../components/Icon";
import { LicenseForm } from "../components/LicenseForm";
import { Logo } from "../components/Logo";
import { useAuth } from "../lib/auth";
import { notify } from "../lib/helpers";
import type { Go, Me } from "../types";

type Mode = "login" | "register" | "admin" | "forgot" | "reset";

// Same rule as the Supabase setting: at least 10 characters, with letters and digits.
const passwordProblem = (password: string) =>
  password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password) ? "Use at least 10 characters, with both letters and digits." : "";

export function AuthPage({ mode, go, onSignIn }: { mode: Mode; go: Go; onSignIn: (me?: Me) => void }) {
  const admin = mode === "admin";
  const register = mode === "register";
  const forgot = mode === "forgot";
  const reset = mode === "reset";
  const auth = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [step, setStep] = useState<1 | 2>(1); // registration: 1 = account, 2 = driver's license

  const submit = async () => {
    if (busy || (register && step === 2)) return; // step 2 has its own button
    setError("");
    if (!auth.configured) { setError("This website is missing its Supabase settings (see .env.local)."); return; }
    if (!reset && !/^\S+@\S+\.\S+$/.test(email.trim())) { setError("Please enter a valid email address."); return; }
    if (register && (!firstName.trim() || !lastName.trim())) { setError("Please enter your first and last name."); return; }
    if ((mode === "login" || admin) && !password) { setError("Please enter your password."); return; }
    if (register || reset) {
      const problem = passwordProblem(password);
      if (problem) { setError(problem); return; }
      if (password !== confirm) { setError("Passwords do not match."); return; }
    }
    setBusy(true);
    try {
      if (forgot) {
        await auth.sendReset(email.trim());
        setSent(true);
      } else if (reset) {
        await auth.setNewPassword(password);
        notify("Your password has been changed.");
        go("fleet");
      } else if (register) {
        const me = await auth.signUp({ email: email.trim(), password, fullName: `${firstName.trim()} ${lastName.trim()}`, phone: phone.trim(), address: address.trim() });
        if (me) setStep(2);
        else { notify("Please check your email to confirm your account, then log in."); go("login"); }
      } else {
        const me = await auth.signIn(email.trim(), password);
        if (admin && me.role !== "ADMIN") { await auth.signOut(); setError("This account is not an administrator."); }
        else onSignIn(me);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const title = admin ? "ADMINISTRATOR ACCESS" : register ? (step === 2 ? "ADD YOUR DRIVER'S LICENSE" : "CREATE YOUR KAZUEE ACCOUNT") : forgot ? "FORGOT YOUR PASSWORD?" : reset ? "SET A NEW PASSWORD" : "WELCOME BACK";
  const subtitle = admin ? "Sign in to manage Kazuee rental operations."
    : register ? (step === 2 ? "Step 2 of 2. We check every renter's license before a rental is approved." : "Join Kazuee and reserve your next exceptional drive.")
    : forgot ? "Enter your email and we will send you a link to reset your password."
    : reset ? "Choose a new password for your account."
    : "Sign in to book your dream car.";
  const eyebrow = admin ? "Kazuee management portal" : register ? `Customer registration · Step ${step} of 2` : forgot || reset ? "Account recovery" : "Customer access";
  const button = admin ? "Administrator login" : register ? "Create account" : forgot ? "Send reset link" : reset ? "Save new password" : "Sign in";

  return <div className="auth-page">
    <div className="auth-visual"><button className="auth-logo" onClick={() => go("home")}><Logo /></button><div><div className="eyebrow">{admin ? "Secure management access" : "Premium journeys begin here"}</div><div className="display-md">{admin ? <>MANAGE.<br /><em>DELIVER. MONITOR.</em></> : <>DRIVE YOUR DREAM.<br /><em>EXPLORE NEGROS.</em></>}</div></div><span>Talisay City · Negros Occidental</span></div>
    <main className="auth-form-wrap">
      <button className="auth-back" onClick={() => go("home")}>← Return to website</button>
      <div className="auth-form" onKeyDown={(e) => { if (e.key === "Enter") submit(); }}>
        <div className="eyebrow">{eyebrow}</div>
        <div className="display-sm">{title}</div>
        <p>{subtitle}</p>
        {sent ? <p className="demo-note">If an account exists for that email, a reset link is on its way. Please check your inbox.</p> : register && step === 2 ? <LicenseForm onDone={() => onSignIn()} /> : <>
        <div className="auth-fields">
          {register && <div className="field-row"><label>First name<input placeholder="Juan" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" /></label><label>Last name<input placeholder="Dela Cruz" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" /></label></div>}
          {!reset && <label>{admin ? "Administrator email" : "Email"}<input type="email" placeholder={admin ? "admin@kazuee.ph" : "you@email.com"} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>}
          {register && <><label>Phone number<input placeholder="+63 917 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></label><label>Address<input placeholder="Talisay City, Negros Occidental" value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" /></label></>}
          {!forgot && <label>{reset ? "New password" : "Password"}<input type="password" placeholder={register || reset ? "At least 10 characters, letters and digits" : "Enter your password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={register || reset ? "new-password" : "current-password"} /></label>}
          {(register || reset) && <label>Confirm password<input type="password" placeholder="Confirm your password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></label>}
        </div>
        {(mode === "login") && <div className="auth-options"><span /><button onClick={() => go("forgotPassword")}>Forgot password?</button></div>}
        {admin && <div className="security-note"><Icon name="shield" /><span>Authorized personnel only.</span></div>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button onClick={submit} disabled={busy} icon="arrow">{busy ? "Please wait..." : button}</Button>
        </>}
        <div className="auth-links">
          {register ? <button onClick={() => go("login")}>Already have an account? <strong>Sign in</strong></button>
            : admin ? <button onClick={() => go("login")}>Return to customer login</button>
            : forgot || reset ? <button onClick={() => go("login")}>Back to login</button>
            : <><button onClick={() => go("register")}>Create customer account</button><span>Are you an administrator?</span><button onClick={() => go("adminLogin")}>Administrator login</button></>}
        </div>
      </div>
    </main>
  </div>;
}
