// Shared browser helpers for the owner screens: sign in with the POS account,
// keep the token in localStorage (shared by every tab), and call the owner-gated RPCs.
// Nothing here writes to a table: every call goes through a function that checks
// platform.is_owner(<brand schema>) on the server.
import { brand } from "./brand";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SCHEMA = brand.data.schema;

export const TOKEN_KEY = "dd_admin_token";

// bucket صور الموقع (public read، والكتابة للمالك بس — sql/15_web_category_images.sql)
export const STORAGE_BUCKET = "site-images";

// refresh اختياري: توكن الدخول بتاع Supabase عمره ساعة، والـ refresh بيخلي الشاشة
// تجدد نفسها بدل ما تقف على «الجلسة انتهت» كل ساعة.
export type AdminSession = { token: string; email: string; refresh?: string };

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
  const s: AdminSession = {
    token: j.access_token as string,
    email: email.trim(),
    refresh: (j.refresh_token as string) || undefined,
  };
  saveSession(s);
  return s;
}

// توكن الدخول بيخلص بعد ساعة. بنجدده بالـ refresh token مرة واحدة، وبنحفظ الجلسة الجديدة.
async function refreshSession(s: AdminSession): Promise<AdminSession | null> {
  if (!s.refresh) return null;
  try {
    const r = await fetch(`${URL_}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { apikey: KEY!, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: s.refresh }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j?.access_token) return null;
    const next: AdminSession = { token: j.access_token as string, email: s.email, refresh: (j.refresh_token as string) || s.refresh };
    saveSession(next);
    return next;
  } catch { return null; }
}

// الدالة أو الجدول نفسه مش موجود في السكيما = ملف الـ SQL ما اتشغّلش فعلًا.
// بنعتمد على كود PostgREST (PGRST202 دالة ناقصة / PGRST205 جدول ناقص) وبس.
// أي رسالة فيها "does not exist" ممكن تطلع من جوه دالة موجودة (حاجة بتنادي عليها ناقصة)،
// والحالة دي الحل مش "شغّل sql/13": الشاشة لازم تقول اسم الحاجة الناقصة.
export function isMissingFn(e: unknown): boolean {
  const code = String((e as { code?: string })?.code ?? "");
  return code === "PGRST202" || code === "PGRST205";
}

// رسالة واحدة لحالة الملف الناقص فعلًا.
export function dbNotReadyMessage(ar: boolean, detail?: string): string {
  const base = ar
    ? "قاعدة البيانات لسه محتاجة ملف الـ SQL بتاعها يتشغّل مرة واحدة في Supabase (sql/13_web_site_editable.sql أو أحدث منه)، وبعدها الحفظ هيشتغل."
    : "The database still needs its SQL file run once in Supabase (sql/13_web_site_editable.sql or newer); saving works after that.";
  const d = (detail ?? "").trim();
  return d ? `${base}\n${ar ? "التفاصيل من قاعدة البيانات: " : "Details from the database: "}${d}` : base;
}

// خطأ راجع من PostgREST: الحالة والكود والرسالة الخام، عشان الشاشة تقول السبب الحقيقي.
export type AdminFailure = { status: number; code: string; message: string; fn?: string };

export class AdminError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "AdminError";
    this.status = status;
    this.code = code;
  }
}

export function adminErrorMessage(f: AdminFailure, ar: boolean): string {
  const status = f.status;
  const code = f.code || "";
  const message = f.message || "";
  const fn = f.fn || "";

  // 1) الجلسة خلصت: توكن الدخول بتاع Supabase عمره ساعة، والتجديد بالـ refresh فشل كمان.
  if (status === 401) {
    return ar
      ? "الجلسة انتهت (توكن الدخول بيخلص بعد ساعة). اضغط «خروج» فوق وادخل تاني بنفس حساب الـ POS."
      : "Your session has ended (the sign-in token lasts one hour). Press “Sign out” above and sign in again with the same POS account.";
  }
  // 2) الحساب مش مالك المتجر، أو الصلاحية مش متسجلة للدالة.
  if (code === "42501" || /permission denied|غير مصرح/i.test(message)) {
    return ar
      ? "السيرفر رفض العملية: الحساب اللي داخل بيه مش مالك المتجر. اتأكد إنك داخل بحساب المالك (نفس حساب الـ POS بتاع البراند ده)."
      : "The server refused: this account is not the store owner. Make sure you are signed in with the owner account (the same account you use in the POS for this brand).";
  }
  // 3) الملف نفسه ما اتشغّلش: الدالة أو الجدول مش موجودين في السكيما.
  if (code === "PGRST202" || code === "PGRST205") return dbNotReadyMessage(ar, message);
  // 4) الدالة موجودة، بس حاجة جواها مش موجودة في قاعدة البيانات.
  if (code === "42883" || code === "42P01") {
    return ar
      ? `الدالة ${fn || "دي"} موجودة في قاعدة البيانات، بس بتنادي على حاجة مش موجودة جواها فبتقف. الرسالة من قاعدة البيانات: ${message}`
      : `The function ${fn || ""} exists in the database but uses something that is missing, so it stops. The database says: ${message}`;
  }
  // 5) أي حاجة تانية: الخطأ زي ما جه، ومعاه الحالة والكود.
  const tag = [String(status), code].filter(Boolean).join(" / ");
  return ar
    ? `قاعدة البيانات ردّت بخطأ (${tag}): ${message || "من غير رسالة"}`
    : `The database returned an error (${tag}): ${message || "no message"}`;
}

// خطأ واحد من رد PostgREST، برسالة مفهومة للشاشة.
function failure(fn: string, status: number, text: string, ar: boolean): AdminError {
  let code = "";
  let msg = "";
  try {
    const j = JSON.parse(text);
    code = String(j?.code ?? "");
    msg = String(j?.message ?? "");
  } catch {
    // مش JSON (صفحة HTML من السيرفر مثلًا): بنشيل الوسوم وناخد أول جزء مقروء.
    msg = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
  }
  return new AdminError(adminErrorMessage({ status, code, message: msg, fn }, ar), status, code);
}

async function callRpc(fn: string, body: unknown, token: string) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      apikey: KEY!, Authorization: `Bearer ${token}`, "Content-Type": "application/json",
      "Accept-Profile": SCHEMA, "Content-Profile": SCHEMA,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  return { status: r.status, ok: r.ok, text: await r.text() };
}

export async function adminRpc<T>(fn: string, body: unknown, token: string, ar = true): Promise<T> {
  let res = await callRpc(fn, body, token);
  // 401 = التوكن خلص. بنجدده مرة واحدة ونعيد نفس النداء بدل ما نقول له «الجلسة انتهت».
  if (res.status === 401) {
    const cur = loadSession();
    if (cur && cur.token === token) {
      const next = await refreshSession(cur);
      if (next) res = await callRpc(fn, body, next.token);
    }
  }
  if (!res.ok) throw failure(fn, res.status, res.text, ar);
  return (res.text ? JSON.parse(res.text) : null) as T;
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
    // البكت نفسه مش موجود = ملف sql/15. أي خطأ تاني (صلاحية، مش مالك، شبكة) بيتعرض زي ما هو
    // بدل ما يتلبّس على إنه ملف ناقص.
    if (/bucket/i.test(body)) throw new Error("تخزين الصور لسه محتاج ملف sql/15_web_category_images.sql يتشغّل مرة واحدة في Supabase");
    throw failure("storage", r.status, body, true);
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
