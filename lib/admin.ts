// Shared browser helpers for the owner screens: sign in with the POS account,
// keep the token in localStorage (shared by every tab), and call the owner-gated RPCs.
// Nothing here writes to a table: every call goes through a function that checks
// platform.is_owner('daily_dose') on the server.
import { brand } from "./brand";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SCHEMA = brand.data.schema;

export const TOKEN_KEY = "dd_admin_token";

export type AdminSession = { token: string; email: string };

// The token lives in localStorage so it follows the owner across tabs: signing in
// once at /ar/admin keeps edit mode on when the site opens in another tab or after
// Telegram's in-app browser swaps pages. It used to live in sessionStorage, which is
// per tab, so loadSession() still looks there once and moves an old session over.
export function loadSession(): AdminSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    if (raw) return JSON.parse(raw) as AdminSession;
  } catch { /* fall through to the old per-tab copy */ }
  try {
    const old = sessionStorage.getItem(TOKEN_KEY);
    if (old) {
      const s = JSON.parse(old) as AdminSession;
      saveSession(s);
      sessionStorage.removeItem(TOKEN_KEY);
      return s;
    }
  } catch { /* ignore */ }
  return null;
}

export function saveSession(s: AdminSession) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(TOKEN_KEY, JSON.stringify(s)); } catch { /* ignore */ }
  // Never leave a copy in the old per-tab slot: it would come back stale.
  try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
}

export function clearSession() {
  if (typeof window === "undefined") return;
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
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

// الدالة لسه مش موجودة في قاعدة البيانات؟ (ملف الـ SQL ما اتشغّلش)
// الشاشات بتستخدم ده عشان تعرض القيم الحالية بدل ما تقف على شاشة فاضية.
export function isMissingFn(e: unknown): boolean {
  const msg = String((e as { message?: string })?.message ?? "");
  return /could not find the function|does not exist|schema cache/i.test(msg);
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
