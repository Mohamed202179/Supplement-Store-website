// حسابات العملاء: Supabase Auth مباشرة من المتصفح بنفس طريقة دخول الإدارة،
// والتوكن بيتحفظ عشان العميل يفضل داخل. كل قراءة أو كتابة لبياناته بتمر
// بدوال قاعدة البيانات اللي بتتأكد من صاحب الجلسة.
import { brand } from "./brand";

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
export function takeHashSession(): { type: string; email: string } | null {
  try {
    const h = window.location.hash?.replace(/^#/, "");
    if (!h) return null;
    const p = new URLSearchParams(h);
    const at = p.get("access_token");
    const rt = p.get("refresh_token");
    if (!at || !rt) return null;
    const type = p.get("type") || "signup";
    if (!["signup", "recovery", "invite", "magiclink", "email_change"].includes(type)) return null;
    saveCustomer({
      access_token: at,
      refresh_token: rt,
      email: p.get("email") || "",
      expires_at: Date.now() + Math.max(0, Number(p.get("expires_in") ?? 3600) - 60) * 1000,
    });
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    return { type, email: p.get("email") || "" };
  } catch { return null; }
}

export function loadCustomer(): CustomerSession | null {
  const s = store();
  if (!s) return null;
  try {
    const raw = s.getItem(STORE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as CustomerSession;
    return v?.access_token ? v : null;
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
    expires_at: Date.now() + Math.max(0, Number(j.expires_in ?? 3600) - 60) * 1000,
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
  return j?.msg || j?.error_description || fallback;
}

export async function signUp(email: string, password: string, fullName: string, phone: string, ar: boolean, lang = "ar"): Promise<{ needsConfirm: boolean }> {
  const to = accountRedirect(lang, "confirmed");
  const r = await fetch(`${URL_}/auth/v1/signup${to ? `?redirect_to=${encodeURIComponent(to)}` : ""}`, {
    method: "POST",
    headers: { apikey: KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password, data: { full_name: fullName.trim(), phone: phone.trim() } }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(authError(j, ar, ar ? "مش قادرين نعمل الحساب، جرّب تاني" : "Could not create the account"));
  if (j?.access_token) { saveCustomer(sessionFromToken(j, email.trim())); return { needsConfirm: false }; }
  return { needsConfirm: true };
}

export async function signIn(email: string, password: string, ar: boolean): Promise<CustomerSession> {
  const r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j?.access_token) throw new Error(authError(j, ar, ar ? "مش قادرين نسجل دخول، جرّب تاني" : "Could not sign in"));
  const s = sessionFromToken(j, email.trim());
  saveCustomer(s);
  return s;
}

export async function signOut(): Promise<void> {
  const s = loadCustomer();
  saveCustomer(null);
  if (!s) return;
  try {
    await fetch(`${URL_}/auth/v1/logout`, { method: "POST", headers: { apikey: KEY!, Authorization: `Bearer ${s.access_token}` } });
  } catch { /* ignore */ }
}

export async function sendReset(email: string, ar: boolean, lang = "ar"): Promise<void> {
  const to = accountRedirect(lang, "reset");
  const r = await fetch(`${URL_}/auth/v1/recover${to ? `?redirect_to=${encodeURIComponent(to)}` : ""}`, {
    method: "POST",
    headers: { apikey: KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim() }),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(authError(j, ar, ar ? "مش قادرين نبعت الرسالة، جرّب تاني" : "Could not send the email"));
  }
}

export async function setPassword(password: string, ar: boolean): Promise<void> {
  const s = await validSession();
  if (!s) throw new Error(ar ? "الرابط انتهى، اطلب رسالة جديدة" : "Link expired, request a new one");
  const r = await fetch(`${URL_}/auth/v1/user`, {
    method: "PUT",
    headers: { apikey: KEY!, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(authError(j, ar, ar ? "مش قادرين نغير الباسورد" : "Could not change the password"));
  }
}

// بيجدد التوكن لو قرب يخلص، ويرجع null لو مفيش جلسة صالحة.
// التجديد وعد واحد مشترك: نداءات متوازية (الدفع والحساب بيندهوا كذا مرة)
// كانت كل واحدة تبعت refresh لوحدها، ومع تدوير التوكن واحدة تنجح وتحفظ
// جلسة جديدة والتانية تفشل بالقديم وتمسحها — العميل يلاقي نفسه بره.
let refreshing: Promise<CustomerSession | null> | null = null;
export async function validSession(): Promise<CustomerSession | null> {
  const s = loadCustomer();
  if (!s) return null;
  if (Date.now() < s.expires_at) return s;
  if (!s.refresh_token) { saveCustomer(null); return null; }
  if (refreshing) return refreshing;
  const refreshToken = s.refresh_token;
  refreshing = (async (): Promise<CustomerSession | null> => {
    try {
      const r = await fetch(`${URL_}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: { apikey: KEY!, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j?.access_token) {
        // ما نمسحش إلا لو المحفوظ هو نفسه اللي فشل: لو جلسة أجدد اتحفظت
        // في النص (تاب تاني مثلًا) بتفضل زي ما هي.
        if (loadCustomer()?.refresh_token === refreshToken) saveCustomer(null);
        return loadCustomer();
      }
      const next = sessionFromToken(j, s.email);
      saveCustomer(next);
      return next;
    } catch { return null; }
    finally { refreshing = null; }
  })();
  return refreshing;
}

export async function customerRpc<T>(fn: string, body: unknown, ar = true): Promise<T> {
  const s = await validSession();
  if (!s) throw new Error(ar ? "لازم تسجل دخول الأول" : "Sign in first");
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      apikey: KEY!, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json",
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

// الدوال دي بتشتغل قبل ما ملف 11 يتشغّل كمان: لو الدالة نفسها لسه مش موجودة
// في قاعدة البيانات، بترجع "مفيش بيانات" بدل ما الصفحة تقع.
function missingFunction(e: any): boolean {
  const t = String(e?.message || "");
  return t.includes("Could not find the function") || t.includes("does not exist") || t.includes("permission denied") || t.includes("PGRST202");
}

export async function loadProfile(): Promise<CustomerProfile | null> {
  try { return await customerRpc<CustomerProfile>("web_customer_ensure", {}); }
  catch (e) { if (missingFunction(e)) return null; throw e; }
}

// بيانات الحساب نفسه من Supabase Auth: الإيميل والاسم والموبايل اللي اتكتبوا وقت التسجيل.
// بتشتغل حتى لو جدول بيانات العملاء لسه مش موجود.
export async function loadAuthUser(): Promise<{ email: string; full_name: string; phone: string; confirmed: boolean } | null> {
  const s = await validSession();
  if (!s) return null;
  try {
    const r = await fetch(`${URL_}/auth/v1/user`, {
      headers: { apikey: KEY!, Authorization: `Bearer ${s.access_token}` },
      cache: "no-store",
    });
    if (!r.ok) return null;
    const j = await r.json();
    const m = j?.user_metadata ?? {};
    // confirmed: الإيميل اتأكد فعلاً (ضغط على رابط التأكيد). كود الخصم ما يظهرش قبل كده.
    const confirmed = Boolean(j?.email_confirmed_at || j?.confirmed_at);
    return { email: String(j?.email ?? s.email ?? ""), full_name: String(m.full_name ?? ""), phone: String(m.phone ?? ""), confirmed };
  } catch { return null; }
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
  catch (e) { if (missingFunction(e)) return false; return false; }
}

export async function resendConfirmation(email: string, ar: boolean, lang = "ar"): Promise<void> {
  const to = accountRedirect(lang, "confirmed");
  const r = await fetch(`${URL_}/auth/v1/resend${to ? `?redirect_to=${encodeURIComponent(to)}` : ""}`, {
    method: "POST",
    headers: { apikey: KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "signup", email: email.trim() }),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(authError(j, ar, ar ? "مش قادرين نبعت الرسالة، جرّب تاني" : "Could not send the email"));
  }
}

export async function checkoutMode(): Promise<"guest" | "account"> {
  if (!URL_ || !KEY) return "guest";
  try {
    const r = await fetch(`${URL_}/rest/v1/rpc/web_checkout_mode`, {
      method: "POST",
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", "Accept-Profile": SCHEMA, "Content-Profile": SCHEMA },
      body: "{}",
      cache: "no-store",
    });
    if (!r.ok) return "guest";
    const v = await r.json();
    return v === "account" ? "account" : "guest";
  } catch { return "guest"; }
}
