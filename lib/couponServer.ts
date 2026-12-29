// فحص الكوبون من السيرفر بس: المتصفح ما بيناديش دالة قاعدة البيانات
// مباشرة، عشان تخمين الكوبونات يعدّي على حد محاولات في مسار السيرفر
// (app/api/coupon) بدل ما يبقى مفتوح بلا حد على Supabase.
// المفتاح السري (SUPABASE_SECRET_KEY) بيتحط في Vercel بس، مش في الكود
// ولا الشات. لو مش موجود بنرجع للمفتاح العام مؤقتًا عشان الكوبون ما
// يتكسرش، وساعتها الحماية الكاملة لسه محتاجة خطوتين: إضافة المفتاح
// السري في Vercel، وبعدها سحب تنفيذ الزائر/المسجل من web_coupon_check
// بـSQL يلصقه المالك بنفسه (sql/35_coupon_check_server_only.sql).
import { brand } from "./brand";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

export type CouponServerResult =
  | { ok: true; code: string; discount: number }
  | { ok: false; kind: "rejected" | "unavailable"; error: string };

function timeoutSignal(ms: number): AbortSignal {
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}

export async function checkCouponOnServer(code: string, subtotal: number): Promise<CouponServerResult> {
  const key = SECRET || ANON;
  if (!URL_ || !key) return { ok: false, kind: "unavailable", error: "إعدادات المتجر غير مكتملة" };
  let r: Response;
  try {
    r = await fetch(`${URL_}/rest/v1/rpc/web_coupon_check`, {
      method: "POST",
      headers: {
        apikey: key,
        // المفاتيح الجديدة sb_secret_ مش JWT، بتتبعت في apikey بس؛
        // المفاتيح القديمة JWT بتتبعت Bearer كمان زي ما كانت.
        ...(key.split(".").length === 3 ? { Authorization: `Bearer ${key}` } : {}),
        "Content-Type": "application/json",
        "Accept-Profile": brand.data.schema,
        "Content-Profile": brand.data.schema,
      },
      body: JSON.stringify({ p_code: code.trim().toUpperCase(), p_subtotal: subtotal }),
      cache: "no-store",
      signal: timeoutSignal(10000),
    });
  } catch {
    return { ok: false, kind: "unavailable", error: "مش قادرين نتحقق من الكوبون دلوقتي، جرّب تاني" };
  }
  const j: any = await r.json().catch(() => null);
  if (!r.ok || !j) {
    if (r.status === 400 && typeof j?.message === "string" && j.message) {
      return { ok: false, kind: "rejected", error: j.message };
    }
    console.error("[dd-coupon] web_coupon_check failed with status", r.status);
    return { ok: false, kind: "unavailable", error: "مش قادرين نتحقق من الكوبون دلوقتي، جرّب تاني" };
  }
  const discount = Number(j.discount ?? 0);
  if (!Number.isFinite(discount) || discount < 0 || discount > Math.max(0, subtotal)) {
    return { ok: false, kind: "rejected", error: "الكوبون غير صحيح" };
  }
  return { ok: true, code: String(j.code ?? code), discount };
}

// فحص كوبون الترحيب من مكوّن سيرفر (الرئيسية): بينادي دالة قاعدة
// البيانات مباشرة من هنا، مش عبر fetch لرابط نسبي /api/coupon/ —
// الرابط النسبي على السيرفر بيرمي TypeError فالفحص كان بيقع دايمًا
// والبوب أب ما بيظهرش أبدًا (فحص 2026-12-29). الملف ده سيرفر بس
// (المفتاح السري ما يدخلش حزمة المتصفح) فممنوع استيراده من أي مكوّن
// عميل؛ العميل بيعدّي على /api/coupon/ زي ما هو.
// الفحص لصلاحية الكود بس بمجموع كبير فوق أي حد أدنى معقول، والنسبة
// المعروضة بتفضل من إعدادات المالك — الخصم الحقيقي بيتحسب عند الطلب.
export async function probeWelcomeCouponOnServer(code: string): Promise<{ code: string }> {
  const c = await checkCouponOnServer(code, 1000000);
  if (!c.ok) throw new Error(c.error);
  return { code: c.code };
}
