import { supabase } from "./supabase";

// Talks to the Kazuee server. The address can be changed with VITE_API_URL later (e.g. when we go live).
const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:3001";

// Adds the logged-in person's ticket (token) so the server knows who is asking.
async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    const headers = { ...(init.headers as Record<string, string> | undefined), ...(await authHeader()) };
    return await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new Error("Could not reach the Kazuee server. Is it running?");
  }
}

// The server answers problems with { "error": "message" }. Show that message to the person.
async function readError(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (data && typeof data.error === "string") return data.error;
  } catch {
    // not JSON, fall through
  }
  return `Request failed (${response.status})`;
}

export async function apiGet<T>(path: string): Promise<T> {
  const response = await send(path);
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as T;
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const response = await send(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as T;
}

export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const response = await send(path, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as T;
}

export async function apiPut<T>(path: string, body: unknown): Promise<T> {
  const response = await send(path, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as T;
}

export async function apiDelete<T = { ok: boolean }>(path: string): Promise<T> {
  const response = await send(path, { method: "DELETE" });
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as T;
}

// Downloads a file from the server (for example the CSV report) and saves it on the person's computer.
export async function apiDownload(path: string, filename: string): Promise<void> {
  const response = await send(path);
  if (!response.ok) throw new Error(await readError(response));
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
