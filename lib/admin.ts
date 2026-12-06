// Shared browser helpers for the owner screens: sign in with the POS account,
// keep the token in localStorage (shared by every tab), and call the owner-gated RPCs.
// Nothing here writes to a table: every call goes through a function that checks
// platform.is_owner('daily_dose') on the server.
import { brand } from "./brand";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SCHEMA = brand.data.schema;

export const TOKEN_KEY = "dd_admin_token";

// bucket صور الموقع (public read، والكتابة للمالك بس — sql/15_web_category_images.sql)
export const STORAGE_BUCKET = "site-images";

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

// الدالة أو الجدول لسه مش موجود في قاعدة البيانات؟ (ملف الـ SQL ما اتشغّلش)
// الشاشات بتستخدم ده عشان تعرض القيم الحالية بدل ما تقف على شاشة فاضية.
export function isMissingFn(e: unknown): boolean {
  const msg = String((e as { message?: string })?.message ?? "");
  return /could not find the function|does not exist|schema cache|pgrst20[25]|42p01|sql\/13_web_site_editable/i.test(msg);
}

// رسالة واحدة لكل الشاشات: قاعدة البيانات لسه محتاجة ملف الـ SQL.
export function dbNotReadyMessage(ar: boolean): string {
  return ar
    ? "قاعدة البيانات لسه محتاجة ملف sql/13_web_site_editable.sql يتشغّل مرة واحدة في Supabase، وبعدها الحفظ هيشتغل."
    : "The database still needs sql/13_web_site_editable.sql run once in Supabase; saving works after that.";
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
    // 401/JWT بس هو اللي معناها إن الجلسة انتهت. دالة أو جدول مش موجود = ملف الـ SQL لسه ما اتشغّلش.
    if (r.status === 401) throw new Error(ar ? "الجلسة انتهت، سجّل دخول تاني" : "Session expired, sign in again");
    if (r.status === 404 || isMissingFn({ message: msg })) throw new Error(dbNotReadyMessage(ar));
    throw new Error(msg);
  }
  return (text ? JSON.parse(text) : null) as T;
}

// بنصغّر الصورة في المتصفح قبل الرفع (أقصى عرض 900px وJPEG) عشان بلاطة القسم
// ما تنزّلش صورة 4 ميجا، وبعد كده بنرفعها على Supabase Storage ونرجّع اللينك العام.
export async function adminUploadImage(file: File, folder: string, token: string): Promise<string> {
  const blob = await downscale(file, 900);
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const r = await fetch(`${URL_}/storage/v1/object/${STORAGE_BUCKET}/${path}`, {
    method: "POST",
    headers: {
      apikey: KEY!, Authorization: `Bearer ${token}`,
      "Content-Type": "image/jpeg", "cache-control": "31536000", "x-upsert": "true",
    },
    body: blob,
  });
  if (!r.ok) {
    const body = await r.text();
    throw new Error(/bucket|policy|row-level/i.test(body)
      ? "تخزين الصور لسه محتاج ملف sql/15_web_category_images.sql يتشغّل مرة واحدة في Supabase"
      : body.slice(0, 300));
  }
  return `${URL_}/storage/v1/object/public/${STORAGE_BUCKET}/${path}`;
}

async function downscale(file: File, maxWidth: number): Promise<Blob> {
  if (typeof document === "undefined") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxWidth / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const out = await new Promise<Blob | null>((res) => canvas.toBlob((b) => res(b), "image/jpeg", 0.82));
    return out ?? file;
  } catch {
    return file; // صيغة المتصفح ما يقدرش يقراها: بنرفع الأصل
  }
}
