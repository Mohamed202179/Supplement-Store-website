// Shared browser helpers for the owner screens: sign in with the POS account,
// keep the token in localStorage (shared by every tab), and call the owner-gated RPCs.
// Nothing here writes to a table: every call goes through a function that checks
// platform.is_owner(<brand schema>) on the server.
import { brand } from "./brand";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SCHEMA = brand.data.schema;

export const TOKEN_KEY = "dd_admin_token";
// وضع «معاينة كعميل» على الموقع (AdminModeProvider): مفتاحه هنا عشان
// الخروج يمسحه مع الجلسة وما يورّثش لدخول لاحق على نفس الجهاز.
export const PREVIEW_MODE_KEY = "dd_admin_preview";

// مهلة لكل نداء حساس: اتصال معلّق ما يعلّقش الدخول/الحفظ/الرفع للأبد.
// المهلة مش معناها فشل مؤكد — الرسالة بتقول «غير مؤكد» ومفيش إعادة صامتة.
function timeoutSignal(ms: number): AbortSignal {
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}
function isTimeout(e: unknown): boolean {
  return e instanceof Error && (e.name === "AbortError" || e.name === "TimeoutError");
}

// bucket صور الموقع (public read، والكتابة للمالك بس — sql/15_web_category_images.sql)
export const STORAGE_BUCKET = "site-images";

// refresh اختياري: توكن الدخول بتاع Supabase عمره ساعة، والـ refresh بيخلي الشاشة
// تجدد نفسها بدل ما تقف على «الجلسة انتهت» كل ساعة.
export type AdminSession = { token: string; email: string; refresh?: string };

// The token lives in localStorage so it follows the owner across tabs: signing in
// once at /ar/admin keeps edit mode on when the site opens in another tab or after
// Telegram's in-app browser swaps pages. It used to live in sessionStorage, which is
// per tab, so loadSession() still looks there once and moves an old session over.
// الجلسة المحفوظة لازم شكلها يبقى جلسة فعلًا (توكن وإيميل نصوص مش فاضية)؛
// قيمة تالفة في التخزين ما ترجعش كأنها جلسة وتوقع الشاشات بعدين.
function parseSession(raw: string | null): AdminSession | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<AdminSession> | null;
    if (!v || typeof v.token !== "string" || !v.token || typeof v.email !== "string" || !v.email) return null;
    return { token: v.token, email: v.email, refresh: typeof v.refresh === "string" && v.refresh ? v.refresh : undefined };
  } catch { return null; }
}

export function loadSession(): AdminSession | null {
  if (typeof window === "undefined") return null;
  try {
    const s = parseSession(localStorage.getItem(TOKEN_KEY));
    if (s) return s;
  } catch { /* fall through to the old per-tab copy */ }
  try {
    const s = parseSession(sessionStorage.getItem(TOKEN_KEY));
    if (s) {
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
  try { localStorage.removeItem(PREVIEW_MODE_KEY); } catch { /* ignore */ }
}

// خروج صريح من الأدمن: الجلسة المحلية بتتمسح فورًا، ومسودة المعاينة
// (كوكيز /preview) بتتمسح عشان اللي يفتح المعاينة بعدها على نفس الجهاز
// ما يشوفش مسودة المالك، والتوكن بيتلغي من السيرفر بنطاق الجلسة دي بس
// (scope=local) فجلسات نفس الحساب على أجهزة/أنظمة تانية ما تتأثرش.
// فشل أي خطوة شبكية ما بيوقفش الخروج المحلي.
export function adminSignOut() {
  const s = loadSession();
  clearSession();
  try {
    void fetch("/api/preview/", { method: "DELETE", signal: timeoutSignal(5000) }).catch(() => { /* الكوكي بيخلص لوحده */ });
  } catch { /* ignore */ }
  if (s && URL_ && KEY) {
    try {
      void fetch(`${URL_}/auth/v1/logout?scope=local`, {
        method: "POST",
        headers: { apikey: KEY, Authorization: `Bearer ${s.token}` },
        signal: timeoutSignal(8000),
      }).catch(() => { /* الجلسة المحلية اتمسحت خلاص */ });
    } catch { /* ignore */ }
  }
}

export async function adminSignIn(email: string, password: string, ar: boolean): Promise<AdminSession> {
  let r: Response;
  try {
    r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: KEY!, "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password }),
      signal: timeoutSignal(15000),
    });
  } catch (e) {
    if (isTimeout(e)) throw new Error(ar ? "الاتصال طول ومش متأكدين الدخول تم ولا لأ. جرّب تدخل تاني." : "The connection timed out and we are not sure sign-in completed. Try signing in again.");
    throw e;
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j?.access_token) {
    throw new Error(j?.error_description || j?.msg || (ar ? "الإيميل أو الباسورد غلط" : "Wrong email or password"));
  }
  const s: AdminSession = {
    token: j.access_token as string,
    email: email.trim(),
    refresh: (j.refresh_token as string) || undefined,
  };
  // الملكية بتتأكد قبل حفظ الجلسة: دخول حساب غير مالك ما يكتبش فوق جلسة
  // المالك المخزنة ويسمّمها. web_admin_categories محمية بالمالك على السيرفر.
  const probe = await callRpc("web_admin_categories", {}, s.token, ar);
  if (!probe.ok) throw failure("web_admin_categories", probe.status, probe.text, ar);
  saveSession(s);
  return s;
}

// توكن الدخول بيخلص بعد ساعة. بنجدده بالـ refresh token مرة واحدة، وبنحفظ الجلسة الجديدة.
// النداءات المتوازية اللي تاخد 401 مع بعض بتشارك وعد تجديد واحد بنفس التوكن،
// بدل ما تتنافس على تدوير Supabase وتكتب جلسة فوق التانية (نفس نمط جلسة العميل).
let refreshInFlight: { refresh: string; promise: Promise<AdminSession | null> } | null = null;

function refreshSessionShared(s: AdminSession): Promise<AdminSession | null> {
  if (!s.refresh) return Promise.resolve(null);
  if (refreshInFlight && refreshInFlight.refresh === s.refresh) return refreshInFlight.promise;
  const promise = refreshSession(s).finally(() => {
    if (refreshInFlight?.promise === promise) refreshInFlight = null;
  });
  refreshInFlight = { refresh: s.refresh, promise };
  return promise;
}

async function refreshSession(s: AdminSession): Promise<AdminSession | null> {
  if (!s.refresh) return null;
  try {
    const r = await fetch(`${URL_}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { apikey: KEY!, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: s.refresh }),
      signal: timeoutSignal(10000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j?.access_token) return null;
    // حارس: لو الجلسة اتغيرت أثناء التجديد (خروج أو دخول حساب آخر) ما نكتبش فوقها.
    const current = loadSession();
    if (!current || current.refresh !== s.refresh) return current && current.email.toLowerCase() === s.email.toLowerCase() ? current : null;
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

async function callRpc(fn: string, body: unknown, token: string, ar = true) {
  let r: Response;
  try {
    r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        apikey: KEY!, Authorization: `Bearer ${token}`, "Content-Type": "application/json",
        "Accept-Profile": SCHEMA, "Content-Profile": SCHEMA,
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: timeoutSignal(30000),
    });
  } catch (e) {
    // مهلة/شبكة في عملية حفظ: النتيجة غير مؤكدة، وما بنعيدش صامتًا.
    if (isTimeout(e)) throw new AdminError(ar ? "الطلب طول ومش متأكدين وصل ولا لأ. اتأكد من الحالة الحالية قبل ما تعيد الحفظ." : "The request timed out and we are not sure it arrived. Check the current state before saving again.", 0, "timeout");
    throw e;
  }
  return { status: r.status, ok: r.ok, text: await r.text() };
}

export async function adminRpc<T>(fn: string, body: unknown, token: string, ar = true): Promise<T> {
  const start = loadSession();
  // توكن البدء مش هو المخزّن = هوية البدء مش معروفة، فإعادة النداء بعد
  // 401 بأي هوية مخزنة ممنوعة: العملية ما تكملش بحساب تاني (continue12).
  const expected = start && start.token === token ? start.email.toLowerCase() : "";
  let res = await callRpc(fn, body, token, ar);
  // 401 = التوكن خلص. بنجدده مرة واحدة ونعيد نفس النداء بدل ما نقول له «الجلسة انتهت».
  if (res.status === 401) {
    const cur = loadSession();
    if (cur && cur.token !== token && (expected && cur.email.toLowerCase() === expected)) {
      // نداء تاني جدّد الجلسة أصلًا لنفس الحساب: بنعيد بالتوكن الجديد.
      // جلسة حساب آخر ما تكملش عملية بدأت بهوية مختلفة.
      res = await callRpc(fn, body, cur.token, ar);
    } else if (cur && (expected && cur.email.toLowerCase() === expected)) {
      const next = await refreshSessionShared(cur);
      const fresh = loadSession();
      const retryToken = fresh && fresh.token !== token && expected && fresh.email.toLowerCase() === expected ? fresh.token : (expected ? next?.token : undefined);
      if (retryToken) res = await callRpc(fn, body, retryToken, ar);
    }
  }
  if (!res.ok) throw failure(fn, res.status, res.text, ar);
  return (res.text ? JSON.parse(res.text) : null) as T;
}

// بنرفع الصورة بأربع نسخ: الأصل (JPEG بأقصى عرض 1200px، وهو اللينك اللي بيتسجل
// في القاعدة)، وجنبه ثلاث نسخ WebP بنفس الاسم: ‎-w1200 للكبيرة، و‎-w600 للكارت،
// و‎-w400 لكارت الموبايل والصور الصغيرة.
// النسخ بتتشتق من اسم الأصل (lib/images.ts)، فمفيش عمود جديد في القاعدة، والأصل
// بيفضل في مكانه، فلو النسخ اتشالت الصفحة بترجع له.
// متصفح قديم مش بيعرف يكتب WebP: بنرفع الأصل بس، والصفحة بترجع له.
// حدود الرفع معلنة قبل أي شغل: نوع صورة معروف، وحجم أقصى، ومتحرك بيترفض
// بدل ما يتحول لإطار ثابت بصمت.
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const UPLOAD_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

async function assertUploadable(file: File) {
  if (!UPLOAD_TYPES.has(file.type)) {
    throw new Error(`نوع الملف «${file.name}» مش صورة معروفة (${file.type || "من غير نوع"}). ارفع JPG أو PNG أو WebP.`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`الصورة «${file.name}» حجمها ${(file.size / 1048576).toFixed(1)}MB، والحد ${MAX_UPLOAD_BYTES / 1048576}MB. صغّرها وارفعها تاني.`);
  }
  if (file.type === "image/gif" || (await isAnimated(file))) {
    throw new Error(`الصورة «${file.name}» GIF أو متحركة، والرفع هنا هيحوّلها لإطار ثابت. حوّلها JPG أو PNG الأول.`);
  }
}

// كشف الحركة من بايتات الملف نفسه: WebP فيه chunk اسمه ANIM، وPNG المتحرك فيه acTL.
async function isAnimated(file: File): Promise<boolean> {
  if (file.type !== "image/webp" && file.type !== "image/png") return false;
  try {
    const head = new Uint8Array(await file.slice(0, 1024 * 1024).arrayBuffer());
    const needle = file.type === "image/webp" ? "ANIM" : "acTL";
    outer: for (let i = 0; i + needle.length <= head.length; i++) {
      for (let j = 0; j < needle.length; j++) if (head[i + j] !== needle.charCodeAt(j)) continue outer;
      return true;
    }
  } catch { /* الفحص نفسه فشل: الفك تحت هيحسم */ }
  return false;
}

export async function adminUploadImage(file: File, folder: string, token: string): Promise<string> {
  // هوية بدء الرفع: لو التوكن اتجدد في تبويب تاني لنفس الحساب، إعادة
  // المحاولة بالتوكن الجديد آمنة؛ هوية مختلفة ما نعيدش بيها أبدًا.
  const startSession = loadSession();
  const startEmail = startSession && startSession.token === token ? startSession.email.toLowerCase() : null;
  await assertUploadable(file);
  const original = await encode(file, 1200, 0.85, "jpeg");
  const base = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const url = await putObject(`${base}.${original.ext}`, original, token, startEmail);
  // نسخ WebP للصورة الأصلية (شفافة لو الأصل شفاف) — بتشتغل للأصل JPEG والشفاف الاتنين.
  if (original.ext === "jpg" || original.ext === "webp" || original.ext === "png") {
    // النسخ مكمّلة: لو واحدة فشلت، اللي بيطلبها بيرجع للأصل.
    for (const [w, q] of [[1200, 0.82], [600, 0.78], [400, 0.74]] as const) {
      try {
        const v = await encode(file, w, q);
        if (v.ext !== "webp") continue;
        await putObject(`${base}-w${w}.webp`, v, token, startEmail);
      } catch { /* نسخة مكملة: اللي بيطلبها بيرجع للأصل */ }
    }
  }
  return url;
}

type Encoded = { blob: Blob; type: string; ext: string };

async function putObject(path: string, data: Encoded, token: string, startEmail: string | null = null): Promise<string> {
  const put = (t: string) => fetch(`${URL_}/storage/v1/object/${STORAGE_BUCKET}/${path}`, {
    method: "POST",
    headers: {
      apikey: KEY!, Authorization: `Bearer ${t}`,
      "Content-Type": data.type, "cache-control": "31536000", "x-upsert": "true",
    },
    body: data.blob,
    signal: timeoutSignal(60000),
  });
  let r: Response;
  try {
    r = await put(token);
  } catch (e) {
    if (isTimeout(e)) throw new Error("رفع الصورة طول ومش متأكدين وصل ولا لأ. اتأكد من الصور الحالية قبل ما ترفع تاني.");
    throw e;
  }
  if (r.status === 401) {
    const cur = loadSession();
    if (cur && cur.token !== token && startEmail && cur.email.toLowerCase() === startEmail) r = await put(cur.token);
    else if (cur && cur.token !== token) {
      // التوكن المخزن لهوية مختلفة أو مجهولة: ما نعيدش بيه.
    }
    else if (cur) {
      const next = await refreshSessionShared(cur);
      const fresh = loadSession();
      const retryToken = fresh && fresh.token !== token && fresh.email.toLowerCase() === cur.email.toLowerCase() ? fresh.token : next?.token;
      if (retryToken) r = await put(retryToken);
    }
  }
  if (!r.ok) {
    const body = await r.text();
    // البكت نفسه مش موجود = ملف sql/15. أي خطأ تاني (صلاحية، مش مالك، شبكة) بيتعرض زي ما هو
    // بدل ما يتلبّس على إنه ملف ناقص.
    if (/bucket/i.test(body)) throw new Error("تخزين الصور لسه محتاج ملف sql/15_web_category_images.sql يتشغّل مرة واحدة في Supabase");
    throw failure("storage", r.status, body, true);
  }
  return `${URL_}/storage/v1/object/public/${STORAGE_BUCKET}/${path}`;
}

// هل الصورة فيها شفافية فعلية؟ بنقيس قناة الشفافية نفسها مش بنفتكر نوع الملف،
// عشان صورة PNG شفافة بيقول عليها المنتقي إنها image/jpeg تفضل شفافة برضه.
// (ده اللي كان بيعمل المربع الأسود: النوع الغلط كان بيعدّي على مسار JPEG،
// والكانفاس الشفاف بيتحول لـJPEG على أسود.)
function hasAlpha(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  try {
    const { data } = ctx.getImageData(0, 0, w, h);
    for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  } catch {
    return false;
  }
  return false;
}

// صورة واحدة بمقاس أقصى وجودة.
// القاعدة: لو الصورة فيها شفافية، بنحفظها WebP (وبعده PNG) عشان الشفافية تفضل —
// مهما كان نوع الملف اللي المنتقي قال عليه. ولو المتصفح مش بيعرف يكتب صيغة فيها
// شفافية، بنحط خلفية **بيضا** تحت الصورة وبعدها JPEG، عشان الشفاف ما يبقاش أسود.
async function encode(file: File, maxWidth: number, quality: number, prefer: "webp" | "jpeg" = "webp"): Promise<Encoded> {
  // فشل الفك أو التحويل = خطأ واضح، مش رفع الأصل الخام لبكت عام.
  const fail = () => new Error(`مش قادرين نقرا الصورة «${file.name}» أو نحوّلها. جرّب صيغة تانية (JPG أو PNG أو WebP).`);
  if (typeof document === "undefined") throw fail();
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch { throw fail(); }
  try {
    if (bitmap.width > 12000 || bitmap.height > 12000 || bitmap.width * bitmap.height > 60_000_000) {
      throw new Error(`أبعاد الصورة «${file.name}» كبيرة زيادة (${bitmap.width}×${bitmap.height}). صغّرها وارفعها تاني.`);
    }
    const scale = Math.min(1, maxWidth / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw fail();
    // رسم على كانفاس فاضي (شفاف) الأول عشان نقيس الشفافية الحقيقية.
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    if (hasAlpha(ctx, canvas.width, canvas.height)) {
      const webpAlpha = await toBlob(canvas, "image/webp", quality);
      if (webpAlpha && webpAlpha.type === "image/webp") return { blob: webpAlpha, type: "image/webp", ext: "webp" };
      const png = await toBlob(canvas, "image/png", quality);
      if (png && png.type === "image/png") return { blob: png, type: "image/png", ext: "png" };
      // آخر حل: خلفية بيضا تحت الصورة، وبعدها JPEG. الشفاف بيتحول أبيض مش أسود.
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "source-over";
      const flat = await toBlob(canvas, "image/jpeg", quality);
      if (flat) return { blob: flat, type: "image/jpeg", ext: "jpg" };
      throw fail();
    }
    if (prefer === "webp") {
      const webp = await toBlob(canvas, "image/webp", quality);
      if (webp && webp.type === "image/webp") return { blob: webp, type: "image/webp", ext: "webp" };
    }
    const jpeg = await toBlob(canvas, "image/jpeg", quality);
    if (jpeg) return { blob: jpeg, type: "image/jpeg", ext: "jpg" };
    throw fail();
  } finally {
    bitmap.close?.();
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((res) => canvas.toBlob((b) => res(b), type, quality));
}
