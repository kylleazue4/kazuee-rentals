import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

// True only when .env.local has real values (not the placeholders from .env.example).
export const supabaseConfigured = Boolean(url && key && !url.includes("your-project-ref") && !key.includes("paste-your"));

// Supabase handles passwords and sessions. The website only ever holds the public (publishable) key.
// PKCE keeps the login links from putting tokens in the address bar, which our #/page addresses rely on.
export const supabase = createClient(supabaseConfigured ? (url as string) : "https://missing.invalid", supabaseConfigured ? (key as string) : "missing", {
  auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
