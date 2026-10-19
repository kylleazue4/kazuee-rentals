import { createClient } from "@supabase/supabase-js";
import type { NextFunction, Request, Response } from "express";
import { prisma } from "./prisma";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY;
if (!url || !key || url.includes("your-project-ref") || key.includes("paste-your")) {
  console.error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are missing in server/.env. See .env.example.");
  process.exit(1);
}

// This server only ever VERIFIES login tickets (tokens). It needs no secret key.
const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

async function findByAuthId(authId: string) {
  return prisma.user.findUnique({ where: { authId } });
}
export type AuthUser = NonNullable<Awaited<ReturnType<typeof findByAuthId>>>;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const errorCode = (error: unknown) => (typeof error === "object" && error !== null && "code" in error ? (error as { code?: string }).code : undefined);
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

// The first time a logged-in person calls the server, create their row in our "users" table.
// Everyone starts as a CUSTOMER. The role is NEVER read from the token: admins are promoted by hand in the database.
async function loadProfile(claims: Record<string, unknown>): Promise<AuthUser | null> {
  const authId = String(claims.sub);
  const existing = await findByAuthId(authId);
  if (existing) return existing;

  const email = text(claims.email, 200).toLowerCase();
  if (!email) return null;
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>; // display details only, never used for permissions

  try {
    return await prisma.user.create({
      data: {
        authId,
        email,
        fullName: text(meta.full_name, 100) || email.split("@")[0],
        phone: text(meta.phone, 30) || null,
        address: text(meta.address, 200) || null,
        role: "CUSTOMER",
      },
    });
  } catch (error) {
    // Two requests at the same moment, or an old test record already uses this email.
    if (errorCode(error) === "P2002") return findByAuthId(authId);
    throw error;
  }
}

// Use on any route that needs a logged-in person.
export async function requireUser(req: Request, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    if (!token) { res.status(401).json({ error: "Please log in." }); return; }

    // Checks the token's signature and expiry against Supabase's public keys.
    const { data, error } = await supabase.auth.getClaims(token);
    const claims = (data?.claims ?? null) as Record<string, unknown> | null;
    if (error || !claims || typeof claims.sub !== "string" || claims.role !== "authenticated" || claims.is_anonymous === true) {
      res.status(401).json({ error: "Your session has expired. Please log in again." });
      return;
    }

    const user = await loadProfile(claims);
    if (!user) {
      res.status(409).json({ error: "This email address is already linked to another record. Please contact Kazuee." });
      return;
    }
    req.user = user;
    next();
  } catch (error) {
    console.error("Login check failed:", error instanceof Error ? error.message : error);
    res.status(500).json({ error: "Could not check your login. Please try again." });
  }
}

// Use AFTER requireUser on admin-only routes.
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== "ADMIN") {
    res.status(403).json({ error: "Administrator access is required." });
    return;
  }
  next();
}
