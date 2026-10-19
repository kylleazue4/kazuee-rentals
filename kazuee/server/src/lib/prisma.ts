import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is missing. Check your .env file.");
}

// TEMPORARY (development only): same relaxed certificate check as in src/index.ts.
// Before going live (Phase 7) we will switch to full verification with Supabase's certificate.
const adapter = new PrismaPg({ connectionString, ssl: { rejectUnauthorized: false } });

export const prisma = new PrismaClient({ adapter });
