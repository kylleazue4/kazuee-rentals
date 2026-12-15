import { supabase } from "./supabase";

export const LICENSE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// A quick check in the browser, only for a friendly message. Supabase checks again on its side.
export function licensePhotoProblem(file: File): string | null {
  if (!(file.type in TYPES)) return "Please choose a JPG, PNG or WebP photo.";
  if (file.size > LICENSE_PHOTO_MAX_BYTES) return "That photo is larger than 5 MB. Please choose a smaller one.";
  return null;
}

// Uploads into the customer's OWN folder of the PRIVATE "driver-licenses" area and returns the file path.
// There is no public link: only the customer and administrators can ever open this photo.
export async function uploadLicensePhoto(file: File): Promise<string> {
  const problem = licensePhotoProblem(file);
  if (problem) throw new Error(problem);
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error("Please log in again, then retry.");
  const path = `${userId}/${crypto.randomUUID()}.${TYPES[file.type]}`;
  const { error } = await supabase.storage.from("driver-licenses").upload(path, file, { contentType: file.type, upsert: false });
  if (error) {
    throw new Error(/row-level security|not authorized|unauthorized/i.test(error.message)
      ? "The photo upload was refused. Please log out, log in again, and retry."
      : error.message);
  }
  return path;
}
