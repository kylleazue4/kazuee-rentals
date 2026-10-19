import { supabase } from "./supabase";

export const PHOTO_MAX_BYTES = 3 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// Quick check in the browser. Supabase checks again on its side, so this is only to give a friendly message.
export function photoProblem(file: File): string | null {
  if (!(file.type in TYPES)) return "Please choose a JPG, PNG or WebP image.";
  if (file.size > PHOTO_MAX_BYTES) return "That photo is larger than 3 MB. Please choose a smaller one.";
  return null;
}

// Uploads the photo under a random name (so it can never overwrite another one) and returns its public address.
export async function uploadVehiclePhoto(file: File): Promise<string> {
  const problem = photoProblem(file);
  if (problem) throw new Error(problem);
  const path = `${crypto.randomUUID()}.${TYPES[file.type]}`;
  const { error } = await supabase.storage.from("vehicle-photos").upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (error) {
    throw new Error(/row-level security|not authorized|unauthorized/i.test(error.message)
      ? "The photo upload was refused. Make sure you are logged in as an administrator and the storage setup SQL has been run."
      : error.message);
  }
  return supabase.storage.from("vehicle-photos").getPublicUrl(path).data.publicUrl;
}
