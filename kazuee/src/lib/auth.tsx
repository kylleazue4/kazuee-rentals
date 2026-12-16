import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { apiGet, apiPut } from "./api";
import { supabase, supabaseConfigured } from "./supabase";
import type { Me } from "../types";

type SignUpInput = { email: string; password: string; fullName: string; phone: string; address: string };

type AuthState = {
  loading: boolean;
  configured: boolean;
  profile: Me | null;
  signIn: (email: string, password: string) => Promise<Me>;
  signUp: (input: SignUpInput) => Promise<Me | null>;
  signOut: () => Promise<void>;
  sendReset: (email: string) => Promise<void>;
  setNewPassword: (password: string) => Promise<void>;
  updateProfile: (input: { fullName: string; phone: string; address: string }) => Promise<Me>;
  refreshProfile: () => Promise<Me | null>;
};

const AuthContext = createContext<AuthState | null>(null);

const friendly = (message: string) => {
  if (message === "Invalid login credentials") return "Incorrect email or password.";
  if (message.includes("already registered")) return "An account with this email already exists. Please log in.";
  if (message.includes("Auth session missing")) return "This reset link is invalid or has expired. Please request a new one.";
  return message;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Me | null>(null);

  // Asks our server who this is (and whether they are a customer or an admin).
  const fetchProfile = async () => {
    const me = await apiGet<Me>("/api/me");
    setProfile(me);
    return me;
  };

  useEffect(() => {
    let active = true;
    // Register the listener before reading the session so recovery events cannot be missed.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") setProfile(null);
      if (event === "PASSWORD_RECOVERY") window.location.hash = "/resetPassword";
    });

    // Supabase exchanges the one-time PKCE code from the reset email for a recovery session.
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        try { await fetchProfile(); } catch { /* server is off or the session is no longer valid */ }
      }
      if (active) setLoading(false);
    }).catch(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  const signIn: AuthState["signIn"] = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(friendly(error.message));
    return fetchProfile();
  };

  const signUp: AuthState["signUp"] = async ({ email, password, fullName, phone, address }) => {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName, phone, address } } });
    if (error) throw new Error(friendly(error.message));
    if (!data.session) return null; // email confirmation is on: the person must confirm first
    return fetchProfile();
  };

  const signOut: AuthState["signOut"] = async () => {
    await supabase.auth.signOut();
    setProfile(null);
  };

  const sendReset: AuthState["sendReset"] = async (email) => {
    // Include the app's hash route in the redirect so the SPA opens the reset form,
    // rather than its default homepage, after Supabase verifies the email link.
    const redirectTo = `${window.location.origin}/#/resetPassword`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw new Error(friendly(error.message));
  };

  const setNewPassword: AuthState["setNewPassword"] = async (password) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(friendly(error.message));
    try { await fetchProfile(); } catch { /* shown on the next page */ }
  };

  // Saves the person's own details on the server, then updates what the website shows (header, profile).
  const updateProfile: AuthState["updateProfile"] = async (input) => {
    const me = await apiPut<Me>("/api/me", input);
    setProfile(me);
    return me;
  };

  // Asks the server again who this is (used to pick up a new license decision).
  const refreshProfile: AuthState["refreshProfile"] = async () => {
    try { return await fetchProfile(); } catch { return null; }
  };

  return <AuthContext.Provider value={{ loading, configured: supabaseConfigured, profile, signIn, signUp, signOut, sendReset, setNewPassword, updateProfile, refreshProfile }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
