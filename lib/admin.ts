// Shared browser helpers for the owner screens: sign in with the POS account,
// keep the token for the tab, and call the owner-gated RPCs.
// Nothing here writes to a table: every call goes through a function that checks
// platform.is_owner('daily_dose') on the server.
import { brand } from "./brand";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SCHEMA = brand.data.schema;

export const TOKEN_KEY = "dd_admin_token";

export type AdminSession = { token: string; email: string };

export function loadSession(): AdminSession | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY);
    return raw ? (JSON.parse(raw) as AdminSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(s: AdminSession) {
  try { sessionStorage.setItem(TOKEN_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

export function clearSession() {
  try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
}

export async function adminSignIn(email: string, password: string, ar: boolean): Promise<AdminSession> {
  const r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j?.access_token) {
    throw new Error(j?.error_description || j?.msg || (ar ? "الإيميل أو الباسورد غلط" : "Wrong email or password"));
  }
  const s = { token: j.access_token as string, email: email.trim() };
  saveSession(s);
  return s;
}

export async function adminRpc<T>(fn: string, body: unknown, token: string, ar = true): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      apikey: KEY!, Authorization: `Bearer ${token}`, "Content-Type": "application/json",
      "Accept-Profile": SCHEMA, "Content-Profile": SCHEMA,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const text = await r.text();
  if (!r.ok) {
    let msg = ar ? "حصلت مشكلة، جرّب تاني" : "Something went wrong, try again";
    try { const j = JSON.parse(text); if (j?.message) msg = j.message; } catch { /* keep */ }
    throw new Error(r.status === 401 ? (ar ? "الجلسة انتهت، سجّل دخول تاني" : "Session expired, sign in again") : msg);
  }
  return (text ? JSON.parse(text) : null) as T;
}
