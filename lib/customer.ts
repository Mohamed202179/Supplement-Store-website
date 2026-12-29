// حسابات العملاء: Supabase Auth مباشرة من المتصفح بنفس طريقة دخول الإدارة،
// والتوكن بيتحفظ عشان العميل يفضل داخل. كل قراءة أو كتابة لبياناته بتمر
// بدوال قاعدة البيانات اللي بتتأكد من صاحب الجلسة.
import { brand } from "./brand";
import { localizeStoreError } from "./errorMessages";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SCHEMA = brand.data.schema;
const STORE_KEY = "dd_customer_session";

export type CustomerSession = { access_token: string; refresh_token: string; email: string; expires_at: number };

export type CustomerProfile = {
  user_id: string; full_name: string; phone: string;
  governorate: string; city: string; address: string; email: string;
};

export type CustomerOrderItem = { name: string; qty: number; price: number; total: number };
export type CustomerOrder = {
  id: string; invoice_number: number | null; subtotal: number; discount: number | null;
  shipping: number; total: number; state: string; payment_method: string;
  created_at: string; items: CustomerOrderItem[] | null;
};

function store(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

// مهلة نداءات الحساب: تعليق خدمة التوكن ما يعلّقش الدفع/الحساب للأبد.
function timeoutSignal(ms: number): AbortSignal {
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}

// مهلة نداء حساس برسالة «غير مؤكد»: العملية ممكن تكون تمت رغم انقطاع الرد،
// فما بنفترضش فشلها ولا بنعيدها صامتًا.
async function timedFetch(url: string, init: RequestInit, ms: number, ar: boolean, uncertainAr: string, uncertainEn: string): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: timeoutSignal(ms) });
  } catch (e) {
    if (e instanceof Error && (e.name === "AbortError" || e.name === "TimeoutError")) {
      throw new Error(ar ? uncertainAr : uncertainEn);
    }
    // فشل شبكة خام (Failed to fetch) ما يتعرضش للعميل بلغة المتصفح.
    console.error("[dd-customer] auth request failed:", e instanceof Error ? e.message : "unknown");
    throw new Error(ar ? "مش قادرين نوصل للسيرفر، اتأكد من النت وجرّب تاني" : "Cannot reach the server — check your connection and try again");
  }
}

// عنوان الصفحة اللي المستخدم واقف عليها، عشان رابط التأكيد أو إعادة التعيين
// يرجع لنفس الموقع اللي طلبه (المعاينة أو الإنتاج).
function origin(): string {
  try { return window.location.origin; } catch { return ""; }
}

function accountRedirect(lang: string, kind: "confirmed" | "reset"): string {
  const o = origin();
  return `${o}/${lang}/account?${kind === "reset" ? "reset=1" : "confirmed=1"}`;
}

// Supabase بيرجّع التوكن في الـ hash بعد التأكيد أو إعادة التعيين.
// بنحوّله لجلسة عادية وبنشيله من العنوان.
export type HashSessionResult = { type: string; email: string; error?: string; errorCode?: string };

export async function takeHashSession(): Promise<HashSessionResult | null> {
  try {
    const h = window.location.hash?.replace(/^#/, "");
    if (!h) return null;
    const p = new URLSearchParams(h);
    const at = p.get("access_token");
    const rt = p.get("refresh_token");
    const err = p.get("error");
    const errCode = p.get("error_code") || "";
    const errDesc = p.get("error_description") || "";
    // hash مالوش علاقة بالحساب (مرساة قسم في الصفحة مثلًا) بيتساب زي ما هو.
    if (!at && !rt && !err && !errCode) return null;
    // أي hash حساب بيتنضف من العنوان دائمًا — نجاح أو خطأ أو نوع غير
    // مقبول — فالتوكنات ما تفضلش في شريط العنوان/السجل.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (err || errCode) {
      const message = errDesc || errCode || err || "";
      try { window.sessionStorage.setItem("dd-auth-hash-error", JSON.stringify({ error: message, errorCode: errCode })); } catch { /* ignore */ }
      console.error("[dd-customer] auth link returned an error:", errCode || err);
      return { type: "error", email: "", error: message, errorCode: errCode };
    }
    if (!at || !rt) return null;
    // نوع الرابط لازم يبقى معلن ومقبول: غيابه ما بقاش بيتعامل كتأكيد حساب،
    // عشان رابط مصنوع يدويًا ما يثبّتش جلسة بصمت.
    const type = p.get("type") || "";
    if (!["signup", "recovery", "invite", "magiclink", "email_change"].includes(type)) {
      console.error("[dd-customer] auth link with unaccepted type was discarded");
      return { type: "error", email: "", error: "unaccepted_link_type", errorCode: "unaccepted_link_type" };
    }
    // التحقق من صاحب التوكنات قبل أي حفظ: بنسأل Supabase عن المستخدم
    // بالتوكن نفسه، والإيميل اللي يتحفظ هو اللي الخدمة رجّعته — مش اللي
    // مكتوب في الرابط. فشل التحقق = مفيش جلسة بتتثبت، والجلسة القائمة
    // (لو فيه) بتفضل زي ما هي.
    let ownerEmail = "";
    try {
      const r = await fetch(`${URL_}/auth/v1/user`, {
        headers: { apikey: KEY!, Authorization: `Bearer ${at}` },
        signal: timeoutSignal(10000),
      });
      if (!r.ok) throw new Error("verify_failed");
      const u = (await r.json().catch(() => null)) as { email?: unknown } | null;
      ownerEmail = typeof u?.email === "string" ? u.email.trim() : "";
      if (!ownerEmail) throw new Error("verify_failed");
    } catch {
      console.error("[dd-customer] auth link session could not be verified; not saved");
      return { type: "error", email: "", error: "unverified_link", errorCode: "unverified_link" };
    }
    // إيميل معلن في الرابط ومختلف عن صاحب التوكنات: رابط ملعوب فيه، ما يتثبتش.
    const claimed = (p.get("email") || "").trim().toLowerCase();
    if (claimed && claimed !== ownerEmail.toLowerCase()) {
      console.error("[dd-customer] auth link email does not match token owner; not saved");
      return { type: "error", email: "", error: "unverified_link", errorCode: "unverified_link" };
    }
    // جلسة حساب مختلف من رابط تأكيد/استعادة: مسودة وكوبون ومفتاح طلب
    // الشخص اللي قبله ما تورّثش للحساب الجديد.
    if ((loadCustomer()?.email ?? "").toLowerCase() !== ownerEmail.toLowerCase()) {
      clearPersonalDrafts();
      try { window.sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ }
      try { window.sessionStorage.removeItem("dd-order-key"); } catch { /* ignore */ }
    }
    saveCustomer({
      access_token: at,
      refresh_token: rt,
      email: ownerEmail,
      expires_at: Date.now() + Math.max(0, Math.min(Number(p.get("expires_in") ?? 3600) || 3600, 7200) - 60) * 1000,
    });
    return { type, email: ownerEmail };
  } catch { return null; }
}

export function loadCustomer(): CustomerSession | null {
  const s = store();
  if (!s) return null;
  try {
    const raw = s.getItem(STORE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as CustomerSession;
    // شكل الجلسة بيتحقق منه: توكنات نصية ووقت انتهاء رقمي، وإلا الجلسة
    // التالفة بتتعامل كأن مفيش جلسة بدل ما تفشل في نص الطلبات.
    if (!v || typeof v.access_token !== "string" || !v.access_token) return null;
    if (typeof v.refresh_token !== "string" || typeof v.expires_at !== "number" || !Number.isFinite(v.expires_at)) return null;
    return { ...v, email: typeof v.email === "string" ? v.email : "" };
  } catch { return null; }
}

function saveCustomer(v: CustomerSession | null) {
  const s = store();
  if (!s) return;
  try { if (v) s.setItem(STORE_KEY, JSON.stringify(v)); else s.removeItem(STORE_KEY); } catch { /* ignore */ }
}

function sessionFromToken(j: any, email: string): CustomerSession {
  return {
    access_token: j.access_token,
    refresh_token: j.refresh_token,
    email,
    expires_at: Date.now() + Math.max(0, Math.min(Number(j.expires_in ?? 3600) || 3600, 7200) - 60) * 1000,
  };
}

function authError(j: any, ar: boolean, fallback: string) {
  const code = String(j?.error_code || j?.error || "");
  const msg = String(j?.msg || j?.error_description || "").toLowerCase();
  if (code.includes("invalid_credentials") || j?.error === "invalid_grant" || msg.includes("invalid login credentials")) return ar ? "الإيميل أو الباسورد غلط" : "Wrong email or password";
  if (code.includes("email_not_confirmed") || msg.includes("not confirmed")) return ar ? "لازم تأكد إيميلك الأول من الرسالة اللي وصلتك" : "Confirm your email first";
  if (code.includes("over_request_rate_limit") || msg.includes("too many")) return ar ? "محاولات كتير في وقت قصير، استنى دقيقة وجرب تاني" : "Too many attempts, wait a minute and try again";
  if (code.includes("user_already_exists") || String(j?.msg || "").includes("already registered")) return ar ? "الإيميل ده متسجل قبل كده" : "This email is already registered";
  if (code.includes("weak_password") || msg.includes("password should be")) return ar ? "الباسورد ضعيف، خليه ٦ حروف على الأقل" : "Password too weak, use at least 6 characters";
  if (code.includes("over_email_send_rate_limit") || j?.status === 429) return ar ? "بعتنالك رسالة قريب، استنى شوية وجرب تاني" : "We just emailed you, wait a moment and try again";
  if (String(j?.msg || "").toLowerCase().includes("is invalid")) return ar ? "الإيميل ده غير صحيح، اكتب إيميل شغال" : "That email is not valid";
  if (code.includes("signup_disabled")) return ar ? "التسجيل متوقف حاليًا" : "Signups are disabled";
  if (code.includes("email_exists")) return ar ? "الإيميل ده متسجل قبل كده" : "This email is already registered";
  // رسالة خام غير معروفة ما تتعرضش للعميل بلغة تانية/تقنية: fallback
  // بلغة الصفحة، والرمز بيتلوج بس (continue11).
  console.error("[dd-customer] auth error", code || j?.status || "unknown");
  return fallback;
}

export async function signUp(email: string, password: string, fullName: string, phone: string, ar: boolean, lang = "ar"): Promise<{ needsConfirm: boolean }> {
  const to = accountRedirect(lang, "confirmed");
  const r = await timedFetch(`${URL_}/auth/v1/signup${to ? `?redirect_to=${encodeURIComponent(to)}` : ""}`, {
    method: "POST",
    headers: { apikey: KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password, data: { full_name: fullName.trim(), phone: phone.trim() } }),
  }, 15000, ar, "الاتصال طول ومش متأكدين الحساب اتعمل ولا لأ. جرّب تسجل دخول الأول، ولو ما نفعش اعمل حساب تاني.", "The connection timed out and we are not sure the account was created. Try signing in first, then sign up again if needed.");
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(authError(j, ar, ar ? "مش قادرين نعمل الحساب، جرّب تاني" : "Could not create the account"));
  if (j?.access_token) { const s = sessionFromToken(j, email.trim()); if ((loadCustomer()?.email ?? "").toLowerCase() !== s.email.toLowerCase()) clearPersonalDrafts(); saveCustomer(s); return { needsConfirm: false }; }
  return { needsConfirm: true };
}

export async function signIn(email: string, password: string, ar: boolean): Promise<CustomerSession> {
  const r = await timedFetch(`${URL_}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
  }, 15000, ar, "الاتصال طول ومش متأكدين الدخول تم ولا لأ. جرّب تدخل تاني.", "The connection timed out and we are not sure sign-in completed. Try signing in again.");
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j?.access_token) throw new Error(authError(j, ar, ar ? "مش قادرين نسجل دخول، جرّب تاني" : "Could not sign in"));
  const s = sessionFromToken(j, email.trim());
  if ((loadCustomer()?.email ?? "").toLowerCase() !== s.email.toLowerCase()) clearPersonalDrafts();
  saveCustomer(s);
  return s;
}

// مسودة الدفع وإيميل الترحيب بيانات شخصية: ما تورّثش للي يدخل بعدها.
function clearPersonalDrafts() {
  try { window.sessionStorage.removeItem("dd-checkout-draft"); } catch { /* ignore */ }
  try { window.sessionStorage.removeItem("dd-signup-email"); } catch { /* ignore */ }
  // كوبون ومفتاح طلب الحساب اللي قبله ما يتلقطوش في طلب الحساب الجديد.
  try { window.sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ }
  try { window.sessionStorage.removeItem("dd-order-key"); } catch { /* ignore */ }
}

export async function signOut(): Promise<void> {
  const s = loadCustomer();
  saveCustomer(null);
  clearPersonalDrafts();
  // بقايا جلسة الشراء ما تورّثش للي يدخل بعدها على نفس الجهاز/التبويب:
  // كوبون الترحيب ومفتاح الطلب بيتمسحوا مع الخروج (السلة نفسها قرار منفصل).
  try { window.sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ }
  try { window.sessionStorage.removeItem("dd-order-key"); } catch { /* ignore */ }
  if (!s) return;
  try {
    await fetch(`${URL_}/auth/v1/logout?scope=local`, // scope=local: خروج العميل من الجهاز ده بس، جلساته على أجهزة تانية ما تقعش (زي الأدمن)
         { method: "POST", headers: { apikey: KEY!, Authorization: `Bearer ${s.access_token}` }, signal: timeoutSignal(8000) });
  } catch (e) { console.error("[dd-customer] signOut request failed:", e instanceof Error ? e.message : "unknown"); }
}

export async function sendReset(email: string, ar: boolean, lang = "ar"): Promise<void> {
  const to = accountRedirect(lang, "reset");
  const r = await timedFetch(`${URL_}/auth/v1/recover${to ? `?redirect_to=${encodeURIComponent(to)}` : ""}`, {
    method: "POST",
    headers: { apikey: KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim() }),
  }, 15000, ar, "الاتصال طول ومش متأكدين الرسالة اتبعتت ولا لأ. استنى شوية وشوف إيميلك قبل ما تطلب تاني.", "The connection timed out and we are not sure the email was sent. Wait a moment and check your inbox before requesting again.");
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(authError(j, ar, ar ? "مش قادرين نبعت الرسالة، جرّب تاني" : "Could not send the email"));
  }
}

export async function setPassword(password: string, ar: boolean): Promise<void> {
  const expected = loadCustomer()?.email.toLowerCase() ?? "";
  const s = await validSession();
  if (!s) throw new Error(ar ? "الرابط انتهى، اطلب رسالة جديدة" : "Link expired, request a new one");
  // هوية الجلسة اتغيرت أثناء التجديد (حساب آخر في تبويب تاني): ما نغيّرش
  // باسورد حساب غير صاحب رابط الاستعادة.
  if (expected && s.email.toLowerCase() !== expected) throw new Error(ar ? "الجلسة اتغيرت، اطلب رسالة جديدة" : "Session changed, request a new link");
  const r = await timedFetch(`${URL_}/auth/v1/user`, {
    method: "PUT",
    headers: { apikey: KEY!, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  }, 15000, ar, "الاتصال طول ومش متأكدين الباسورد اتغير ولا لأ. جرّب تدخل بالباسورد الجديد الأول.", "The connection timed out and we are not sure the password changed. Try signing in with the new password first.");
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(authError(j, ar, ar ? "مش قادرين نغير الباسورد" : "Could not change the password"));
  }
}

// بيجدد التوكن لو قرب يخلص، ويرجع null لو مفيش جلسة صالحة.
// التجديد وعد واحد مشترك: نداءات متوازية (الدفع والحساب بيندهوا كذا مرة)
// كانت كل واحدة تبعت refresh لوحدها، ومع تدوير التوكن واحدة تنجح وتحفظ
// جلسة جديدة والتانية تفشل بالقديم وتمسحها — العميل يلاقي نفسه بره.
let refreshing: { refresh: string; promise: Promise<CustomerSession | null> } | null = null;

// رفض صريح من خدمة التوكن (توكن تجديد ميت فعلًا) هو وحده اللي يمسح
// الجلسة. عطل عابر (5xx/429/شبكة/رد مشوّه) بيحتفظ بالجلسة المحفوظة
// وبيرجع null للمحاولة دي بس، فالعميل ما يتطردش من حسابه بسبب لحظة عطل
// والمحاولة الجاية تقدر تنجح بنفس توكن التجديد.
function explicitRefreshRejection(status: number, j: any): boolean {
  if (status !== 400 && status !== 401) return false;
  const code = String(j?.error_code || j?.error || "");
  return code === "invalid_grant"
    || code.includes("refresh_token_not_found")
    || code.includes("refresh_token_already_used")
    || code.includes("session_not_found");
}

function refreshStored(s: CustomerSession): Promise<CustomerSession | null> {
  // الوعد المشترك مربوط بتوكن التجديد نفسه: حساب تاني ما ياخدش جلسة الأول.
  if (refreshing && refreshing.refresh === s.refresh_token) return refreshing.promise;
  const refreshToken = s.refresh_token;
  const promise = (async (): Promise<CustomerSession | null> => {
    try {
      const r = await fetch(`${URL_}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: { apikey: KEY!, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
        signal: timeoutSignal(10000),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || typeof j?.access_token !== "string" || typeof j?.refresh_token !== "string") {
        const current = loadCustomer();
        // جلسة أجدد اتحفظت في النص (تاب تاني مثلًا) بتفضل زي ما هي وبتتستخدم.
        if (current && current.refresh_token !== refreshToken) return current.email.toLowerCase() === s.email.toLowerCase() ? current : null;
        if (explicitRefreshRejection(r.status, j)) {
          saveCustomer(null);
        } else {
          console.error("[dd-customer] session refresh failed transiently with status", r.status, "; keeping stored session");
        }
        return null;
      }
      // حارس: خروج أو دخول حساب آخر أثناء التجديد ما يتكتبش فوقه.
      const current = loadCustomer();
      if (!current || current.refresh_token !== refreshToken) return current && current.email.toLowerCase() === s.email.toLowerCase() ? current : null;
      const next = sessionFromToken(j, s.email);
      saveCustomer(next);
      return next;
    } catch (e) {
      // خطأ شبكة/مهلة: الجلسة بتفضل محفوظة لمحاولة جاية.
      console.error("[dd-customer] session refresh request failed; keeping stored session:", e instanceof Error ? e.message : "unknown");
      const current = loadCustomer();
      return current && current.refresh_token !== refreshToken && current.email.toLowerCase() === s.email.toLowerCase() ? current : null;
    }
    finally { if (refreshing?.refresh === refreshToken) refreshing = null; }
  })();
  refreshing = { refresh: refreshToken, promise };
  return promise;
}

export async function validSession(): Promise<CustomerSession | null> {
  const s = loadCustomer();
  if (!s) return null;
  if (Date.now() < s.expires_at) return s;
  if (!s.refresh_token) { saveCustomer(null); return null; }
  return refreshStored(s);
}

// تجديد قسري مرة واحدة (عند 401 من RPC رغم إن الجلسة شكلها لسه سارية):
// لو تاب تاني جدّد في النص بنستخدم جلسته، وإلا بنجدّد بنفس الوعد المشترك.
async function forceRefresh(s: CustomerSession): Promise<CustomerSession | null> {
  const current = loadCustomer();
  if (current && current.access_token !== s.access_token && Date.now() < current.expires_at) return current.email.toLowerCase() === s.email.toLowerCase() ? current : null;
  const base = current && current.email.toLowerCase() === s.email.toLowerCase() ? current : s;
  if (!base.refresh_token) return null;
  return refreshStored(base);
}

export async function customerRpc<T>(fn: string, body: unknown, ar = true): Promise<T> {
  const s = await validSession();
  if (!s) throw new Error(ar ? "لازم تسجل دخول الأول" : "Sign in first");
  // الهوية اتبدلت أثناء التجديد: ما ننفذش العملية بتوكن حساب غير المعروض.
  const stored = loadCustomer();
  if (!stored || stored.email.toLowerCase() !== s.email.toLowerCase()) throw new Error(ar ? "الجلسة اتغيرت، حدّث الصفحة وحاول تاني" : "Session changed — refresh and try again");
  const call = (token: string) => fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      apikey: KEY!, Authorization: `Bearer ${token}`, "Content-Type": "application/json",
      "Accept-Profile": SCHEMA, "Content-Profile": SCHEMA,
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: timeoutSignal(20000),
  });
  let r = await call(s.access_token);
  // 401 رغم جلسة شكلها سارية (انتهت من ناحية الخادم): تجديد مرة واحدة
  // وإعادة النداء، بدل رمي «الجلسة انتهت» على طول.
  if (r.status === 401) {
    const renewed = await forceRefresh(s).catch(() => null);
    if (renewed && renewed.access_token !== s.access_token && renewed.email.toLowerCase() === s.email.toLowerCase()) {
      r = await call(renewed.access_token);
    }
  }
  const text = await r.text();
  if (!r.ok) {
    let msg = ar ? "حصلت مشكلة، جرّب تاني" : "Something went wrong, try again";
    try {
      const j = JSON.parse(text);
      // رسائل قاعدة البيانات عربية: للعربي زي ما هي، وللإنجليزي من خريطة
      // الرسائل المعروفة أو عامة — النص الخام ما يعديش (continue11).
      if (j?.message) msg = ar ? String(j.message) : localizeStoreError(String(j.message), "en", "order") === "We could not place your order — please try again" ? msg : localizeStoreError(String(j.message), "en", "order");
    } catch { /* keep */ }
    if (r.status >= 500) console.error("[dd-customer] rpc", fn, "failed with status", r.status);
    throw new Error(r.status === 401 ? (ar ? "الجلسة انتهت، سجّل دخول تاني" : "Session expired, sign in again") : msg);
  }
  return (text ? JSON.parse(text) : null) as T;
}

// الدوال دي بتشتغل قبل ما ملف 11 يتشغّل كمان: لو الدالة نفسها لسه مش موجودة
// في قاعدة البيانات، بترجع "مفيش بيانات" بدل ما الصفحة تقع.
function missingFunction(e: any): boolean {
  const t = String(e?.message || "");
  // «permission denied» مش دالة مفقودة: دي مشكلة صلاحيات حقيقية لازم
  // تظهر كخطأ، مش تتخفى كـ«غير متاح» وتضيع من قدام محمد.
  return t.includes("Could not find the function") || t.includes("does not exist") || t.includes("PGRST202");
}

export async function loadProfile(): Promise<CustomerProfile | null> {
  try { return await customerRpc<CustomerProfile>("web_customer_ensure", {}); }
  catch (e) { if (missingFunction(e)) return null; throw e; }
}

// بيانات الحساب نفسه من Supabase Auth: الإيميل والاسم والموبايل اللي اتكتبوا وقت التسجيل.
// بتشتغل حتى لو جدول بيانات العملاء لسه مش موجود.
export type AuthUser = { email: string; full_name: string; phone: string; confirmed: boolean; error?: boolean };

export async function loadAuthUser(): Promise<AuthUser | null> {
  const s = await validSession();
  if (!s) return null;
  const call = (token: string) => fetch(`${URL_}/auth/v1/user`, {
    headers: { apikey: KEY!, Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: timeoutSignal(10000),
  });
  try {
    let r = await call(s.access_token);
    if (r.status === 401) {
      const renewed = await forceRefresh(s).catch(() => null);
      if (renewed && renewed.access_token !== s.access_token) r = await call(renewed.access_token);
    }
    if (!r.ok) {
      // فشل جلب بيانات الحساب بيتميّز بعلم error عن «إيميل غير مؤكد»:
      // الواجهة تقدر تقول «مش قادرين نجيب بيانات حسابك» بدل ما كود
      // الترحيب يختفي بصمت كأن الإيميل مش مؤكد.
      console.error("[dd-customer] loadAuthUser failed with status", r.status);
      return { email: s.email ?? "", full_name: "", phone: "", confirmed: false, error: true };
    }
    const j = await r.json();
    const m = j?.user_metadata ?? {};
    // confirmed: الإيميل اتأكد فعلاً (ضغط على رابط التأكيد). كود الخصم ما يظهرش قبل كده.
    const confirmed = Boolean(j?.email_confirmed_at || j?.confirmed_at);
    return { email: String(j?.email ?? s.email ?? ""), full_name: String(m.full_name ?? ""), phone: String(m.phone ?? ""), confirmed };
  } catch (e) {
    console.error("[dd-customer] loadAuthUser request failed:", e instanceof Error ? e.message : "unknown");
    return { email: s.email ?? "", full_name: "", phone: "", confirmed: false, error: true };
  }
}

export type SaveProfileResult = { profile: CustomerProfile | null; saved: boolean; unavailable: boolean };

export async function saveProfile(p: { full_name: string; phone: string; governorate: string; city: string; address: string }): Promise<SaveProfileResult> {
  try {
    const profile = await customerRpc<CustomerProfile>("web_customer_save_profile", {
      p_full_name: p.full_name, p_phone: p.phone, p_governorate: p.governorate, p_city: p.city, p_address: p.address,
    });
    return { profile, saved: true, unavailable: false };
  } catch (e) {
    if (missingFunction(e)) return { profile: null, saved: false, unavailable: true };
    throw e;
  }
}

export type OrdersResult = { orders: CustomerOrder[]; unavailable: boolean };

export async function loadMyOrders(): Promise<OrdersResult> {
  try { return { orders: await customerRpc<CustomerOrder[]>("web_customer_orders", {}), unavailable: false }; }
  catch (e) { if (missingFunction(e)) return { orders: [], unavailable: true }; throw e; }
}

// بيربط الطلب اللي لسه اتسجل بصاحبه. لو الدالة لسه مش موجودة، الطلب نفسه
// بيتم عادي وبنكمل من غير ربط.
export async function attachOrder(orderId: string, key: string): Promise<boolean> {
  try { return await customerRpc<boolean>("web_customer_attach_order", { p_order_id: orderId, p_key: key }); }
  catch (e) {
    // فشل الربط ما بيعديش بصمت في اللوج (الطلب نفسه اتسجل وبيكمل).
    console.error("[dd-customer] attachOrder failed:", e instanceof Error ? e.message : "unknown");
    return false;
  }
}

export async function resendConfirmation(email: string, ar: boolean, lang = "ar"): Promise<void> {
  const to = accountRedirect(lang, "confirmed");
  const r = await timedFetch(`${URL_}/auth/v1/resend${to ? `?redirect_to=${encodeURIComponent(to)}` : ""}`, {
    method: "POST",
    headers: { apikey: KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "signup", email: email.trim() }),
  }, 15000, ar, "الاتصال طول ومش متأكدين الرسالة اتبعتت ولا لأ. استنى شوية وشوف إيميلك قبل ما تطلب تاني.", "The connection timed out and we are not sure the email was sent. Wait a moment and check your inbox before requesting again.");
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(authError(j, ar, ar ? "مش قادرين نبعت الرسالة، جرّب تاني" : "Could not send the email"));
  }
}

