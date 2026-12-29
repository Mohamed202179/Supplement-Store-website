import { NextRequest, NextResponse } from "next/server";
import { brand } from "@/lib/brand";
import { localizeStoreError } from "@/lib/errorMessages";
import { GOVERNORATES } from "@/lib/orders";
import { readJsonLimitedResult } from "@/lib/limitedBody";
import type { Lang } from "@/lib/types";
import { getSiteContent } from "@/lib/site";

// Places a storefront order through <brand schema>.web_place_order (brand.data.schema).
// The browser never sends prices: the function reads them from products, locks the rows,
// checks stock and writes the POS sale. The client only sends product ids and quantities.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// حد حجم جسم الطلب: طلب شرعي (٥٠ سطرًا كحد أقصى + بيانات توصيل) أصغر من
// كده بكتير؛ الأكبر بيترفض قبل الـparse بدل ما يتحمّل كله في الذاكرة.
const MAX_BODY_BYTES = 64 * 1024;

// حد محاولات الطلب لكل IP (نفس نمط حد الكوبون): طلبات وهمية متكررة من
// نفس الجهاز بتتوقف قبل قاعدة البيانات. العدّاد في ذاكرة نسخة السيرفر،
// طبقة أولى ضد الإغراق السريع ومش بديل عن حماية قاعدة البيانات.
const ORDER_WINDOW_MS = 15 * 60 * 1000;
const ORDER_MAX_ATTEMPTS = 10;
const orderAttempts: Map<string, number[]> =
  (globalThis as any).__ddOrderRateLimit ?? ((globalThis as any).__ddOrderRateLimit = new Map());

// مهلة نداءات Supabase الخادمية: تعليق قاعدة البيانات ما يعلّقش طلب العميل
// لحد مهلة المنصة. مهلة تسجيل الطلب أقل من مهلة الواجهة (٢٥ ثانية) عشان
// الواجهة تستلم ردًا واضحًا بدل انقطاع صامت.
function timeoutSignal(ms: number): AbortSignal {
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}

type Item = { product_id: string; qty: number };
type BundleItem = { bundle_id: string; qty: number };

// دمج البنود المكررة بنفس المعرّف قبل فحص حد الكمية: بندين لنفس المنتج
// بكمية ٢٠ لكل واحد كانوا بيعدّوا فحص البند الواحد وبيوصلوا قاعدة البيانات
// بـ٤٠. أي بند شكله غلط (معرّف غير نصي/كمية غير رقمية) بيرفض الطلب كله
// برسالة واضحة بدل ما يتشال بصمت أو يتحوّل بـString()/Number().
function mergeItems(raw: unknown, idField: "product_id" | "bundle_id", maxQty: number): Map<string, number> | null {
  if (!Array.isArray(raw)) return null;
  const merged = new Map<string, number>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    const id = (entry as Record<string, unknown>)[idField];
    const qty = (entry as Record<string, unknown>).qty;
    if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return null;
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty <= 0) return null;
    // نفس المعرّف بحروف كبيرة وصغيرة بند واحد: من غير التطبيع سقف
    // الكمية كان بيتجاوز بسطرين لنفس المنتج.
    const normId = id.toLowerCase();
    merged.set(normId, (merged.get(normId) ?? 0) + qty);
  }
  for (const qty of merged.values()) if (qty > maxQty) return null;
  return merged;
}

// حقل نصي من جسم الطلب: غير النصي بيترفض (null) بدل ما يتحوّل
// "[object Object]" ويعدّي فحص الطول، والأطول من الحد بيترفض بدل ما يتقصّ
// بصمت والعميل ما يعرفش إن عنوانه/ملاحظاته اتقصّت.
function textField(v: unknown, maxLen: number): string | null {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length > maxLen ? null : t;
}

// تنضيف رقم الموبايل بنفس منطق واجهة الدفع (أرقام عربية/مسافات/شرطات)
// قبل مطابقة نفس النمط المصري، فالخادم ما يقبلش رقم الواجهة بترفضه.
const cleanPhone = (v: string) => {
  const raw = v
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[^0-9+]/g, "");
  return raw.startsWith("+") ? "+" + raw.slice(1).replace(/\+/g, "") : raw.replace(/\+/g, "");
};

export async function POST(req: NextRequest) {
  // رسالة الخطأ بلغة صفحة العميل (body.lang): العربي زي ما هو بالحرف،
  // والإنجليزي من خريطة الرسائل المعروفة، وغير المعروف رسالة عامة —
  // نص قاعدة البيانات الخام ما بيعديش للعميل. عرض بس، الحساب زي ما هو.
  // (محلية جوه الطلب نفسه، مش متغير عام يتلخبط بين طلبين متوازيين.)
  let reqLang: Lang = "ar";
  const fail = (message: string, status = 400, extra?: Record<string, string>) =>
    NextResponse.json({ ok: false, error: localizeStoreError(message, reqLang, "order") }, { status, headers: { "Cache-Control": "no-store", ...extra } });
  if (!URL_ || !KEY) return fail("إعدادات المتجر غير مكتملة على السيرفر", 500);
  // طلب الشراء من نفس الموقع بس: Origin غريب = رفض (حماية CSRF للمتصفح).
  const origin = req.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== req.headers.get("host")) return fail("طلب غير صالح", 403); }
    catch { return fail("طلب غير صالح", 403); }
  }

  // الطلب بيقبل زائر: لو مفيش توكن عميل، النداء بيتعمل بمفتاح الموقع العام
  // (نفس اللي المتصفح بيستخدمه)، وقاعدة البيانات هي اللي بتحمي السعر والمخزون.
  // قراءة بالبث بحد فعلي: Content-Length ممكن يغيب أو يكذب مع chunked،
  // فالحد بيُفرض أثناء القراءة مش بعد تحميل الجسم كله (continue11).
  const parsed = await readJsonLimitedResult(req, MAX_BODY_BYTES);
  if (!parsed.ok) return fail("طلب غير صالح", parsed.tooLarge ? 413 : 400);
  const body: any = parsed.value;
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("طلب غير صالح");
  reqLang = body?.lang === "en" ? "en" : "ar";

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const hasToken = token.split(".").length === 3 && token !== KEY;
  const auth = hasToken ? token : KEY;
  // «مسجل» مش توكن شكله JWT بس: توكن مزيّف/منتهي كان بيعدّي فحص الزوار
  // المسبق وبعدين الطلب يقع برسالة عامة. بنتحقق عند Supabase Auth زي
  // /api/offer؛ غير الصالح بيترفض برسالة تسجيل دخول واضحة. فشل شبكي في
  // التحقق نفسه ما بيقفلش الطلب: بيكمل وقاعدة البيانات هي الحَكَم.
  let signedIn = false;
  if (hasToken) {
    try {
      const r = await fetch(`${URL_}/auth/v1/user`, {
        headers: { apikey: KEY, Authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: timeoutSignal(8000),
      });
      if (r.ok) signedIn = true;
      else if (r.status === 401 || r.status === 403) return fail("جلستك انتهت، سجّل دخولك تاني عشان تكمل الطلب", 401);
      else signedIn = true; // خدمة التوكن مش متاحة: ما نعاقبش العميل، القاعدة تحسم
    } catch { signedIn = true; }
  }


  const key = typeof body?.idempotency_key === "string" ? body.idempotency_key.trim() : "";
  if (key.length < 8 || key.length > 128) return fail("مفتاح الطلب غير صحيح");

  const rawItems: unknown = body?.items ?? [];
  const rawBundles: unknown = body?.bundles ?? [];
  if (Array.isArray(rawItems) && rawItems.length > 50) return fail("عدد الأصناف كبير");
  if (Array.isArray(rawBundles) && rawBundles.length > 20) return fail("عدد الأصناف كبير");
  const mergedItems = mergeItems(rawItems, "product_id", 20);
  const mergedBundles = mergeItems(rawBundles, "bundle_id", 10);
  if (!mergedItems || !mergedBundles) return fail("كمية غير صحيحة");
  const items: Item[] = [...mergedItems].map(([product_id, qty]) => ({ product_id, qty }));
  const bundles: BundleItem[] = [...mergedBundles].map(([bundle_id, qty]) => ({ bundle_id, qty }));
  if (items.length === 0 && bundles.length === 0) return fail("السلة فاضية");

  const method = typeof body?.payment_method === "string" ? body.payment_method : "";
  if (!["instapay", "vodafone_cash", "cod"].includes(method)) return fail("اختار طريقة الدفع");

  // حد المحاولات قبل أي نداء لقاعدة البيانات.
  const ip = req.headers.get("x-real-ip")?.trim()
    || (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const now = Date.now();
  const attempts = (orderAttempts.get(ip) ?? []).filter((ts) => now - ts < ORDER_WINDOW_MS);
  if (attempts.length >= ORDER_MAX_ATTEMPTS) {
    const retry = Math.max(1, Math.ceil((attempts[0] + ORDER_WINDOW_MS - now) / 1000));
    return fail("محاولات كتير، استنى شوية وجرّب تاني", 429, { "Retry-After": String(retry) });
  }
  attempts.push(now);
  orderAttempts.set(ip, attempts);
  if (orderAttempts.size > 5000) {
    for (const [k, v] of orderAttempts) {
      if (v.every((ts) => now - ts >= ORDER_WINDOW_MS)) orderAttempts.delete(k);
      if (orderAttempts.size <= 5000) break;
    }
    // سقف صلب: مداخل نشطة فوق الحد ما تكبّرش الذاكرة بلا نهاية.
    while (orderAttempts.size > 20000) {
      const oldest = orderAttempts.keys().next().value;
      if (oldest === undefined || oldest === ip) break;
      orderAttempts.delete(oldest);
    }
  }

  // إعدادات المالك بتتفرض هنا كمان، مش في الواجهة بس: زائر والشراء
  // للزوار مقفول، أو طريقة دفع مش مفعّلة، بيترفض قبل قاعدة البيانات
  // (اللي فيها نفس الفحص بتريجر). فشل قراءة الإعدادات ما بيفتحش باب:
  // الطلب بيكمل لفحص قاعدة البيانات نفسه.
  try {
    const site = await getSiteContent();
    // فشل قراءة الإعدادات: القيم افتراضيات (دفع مقفول/زوار مفتوحين)،
    // فالفحص المسبق بيتلغي والحسم لفحص قاعدة البيانات (التريجر) زي ما
    // التعليق فوق ناوي — بدل رفض كل الطلبات على فشل قراءة عابر.
    if (!site.settingsFailed) {
    if (!signedIn && !site.guestCheckout) return fail("سجّل دخولك عشان تكمل الطلب", 401);
    const payOn = method === "cod" ? site.pay.cod
      : method === "instapay" ? site.pay.instapay && Boolean(site.instapay.trim())
      : site.pay.vodafoneCash && Boolean(site.vodafoneCash.trim());
    if (!payOn) return fail("طريقة الدفع دي مش متاحة دلوقتي");
    }
  } catch { /* فحص قاعدة البيانات هو الحَكَم الأخير */ }

  const rawCustomer = body?.customer;
  if (!rawCustomer || typeof rawCustomer !== "object" || Array.isArray(rawCustomer)) return fail("طلب غير صالح");
  const name = textField(rawCustomer.name, 120);
  const phoneRaw = textField(rawCustomer.phone, 20);
  const governorateRaw = textField(rawCustomer.governorate, 60);
  const city = textField(rawCustomer.city, 60);
  const address = textField(rawCustomer.address, 400);
  const notes = textField(rawCustomer.notes, 400);
  if (name === null || phoneRaw === null || governorateRaw === null || city === null || address === null || notes === null) {
    return fail("طلب غير صالح");
  }
  // المحافظة من نفس القائمة المغلقة بتاعة الواجهة (عربي أو إنجليزي)،
  // وبتتخزن بصيغتها العربية زي ما الواجهة بتبعتها بالظبط.
  const governorate = GOVERNORATES.find(
    (g) => g.ar === governorateRaw || g.en.toLowerCase() === governorateRaw.toLowerCase(),
  )?.ar;
  const phone = cleanPhone(phoneRaw);
  const customer = { name, phone, governorate: governorate ?? "", city, address, notes };

  // نفس فحص واجهة الدفع، بس بدري وبرسالة واضحة قبل ما ننادي قاعدة البيانات.
  if (customer.name.length < 3) return fail("اكتب الاسم بالكامل");
  if (!/^(\+?20)?0?1[0125][0-9]{8}$/.test(customer.phone)) return fail("رقم الموبايل غير صحيح");
  if (!governorate) return fail("اختار المحافظة");
  if (customer.address.length < 6) return fail("اكتب العنوان بالتفصيل");

  // مرجع التحويل لطرق التحويل بس، ومتقصّ من المسافات: مرجع طريقة سابقة
  // ما يتلزقش في طلب دفع عند الاستلام.
  const reference = textField(body?.payment_reference, 120);
  if (reference === null) return fail("طلب غير صالح");
  const couponRaw = textField(body?.coupon, 40);
  if (couponRaw === null) return fail("طلب غير صالح");

  const payload = {
    p_key: key,
    p_customer: customer,
    p_items: items,
    p_payment_method: method,
    p_payment_reference: method === "cod" || !reference ? null : reference,
    p_coupon: couponRaw ? couponRaw.toUpperCase() : null,
    p_bundles: bundles,
  };

  let res: Response;
  try {
    res = await fetch(`${URL_}/rest/v1/rpc/web_place_order`, {
      method: "POST",
      headers: {
        apikey: KEY,
        Authorization: `Bearer ${auth}`,
        "Content-Type": "application/json",
        "Accept-Profile": brand.data.schema,
        "Content-Profile": brand.data.schema,
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: timeoutSignal(20000),
    });
  } catch (e) {
    console.error("[dd-orders] web_place_order request failed:", e instanceof Error ? e.message : "unknown");
    return fail("مش قادرين نوصل للسيرفر، جرّب تاني", 502);
  }

  const text = await res.text();
  if (!res.ok) {
    let message = "مش قادرين نسجّل الطلب، جرّب تاني";
    try {
      const j = JSON.parse(text);
      if (typeof j?.message === "string" && j.message.trim()) message = j.message.trim();
    } catch { /* keep default */ }
    if (res.status >= 500) console.error("[dd-orders] web_place_order failed with status", res.status);
    return fail(message, res.status === 400 || res.status === 409 ? 400 : 502);
  }

  let order: any;
  try { order = JSON.parse(text); } catch { return fail("رد غير متوقع من السيرفر", 502); }
  if (!order || typeof order !== "object" || Array.isArray(order)) return fail("رد غير متوقع من السيرفر", 502);

  // ربط الطلب بالعميل. فشل الربط ما يلغيش الطلب، بس ما بيعديش بصمت:
  // بيتلوّج هنا وبيوصل للواجهة بعلم linked عشان تنبّه العميل إن الطلب
  // ممكن ما يظهرش في «طلباتي» بدل ما يكتشف بنفسه.
  let linked = false;
  if (order?.order_id && signedIn) {
    try {
      const linkRes = await fetch(`${URL_}/rest/v1/rpc/web_customer_attach_order`, {
        method: "POST",
        headers: {
          apikey: KEY, Authorization: `Bearer ${auth}`, "Content-Type": "application/json",
          "Accept-Profile": brand.data.schema, "Content-Profile": brand.data.schema,
        },
        body: JSON.stringify({ p_order_id: order.order_id, p_key: key }),
        cache: "no-store",
        signal: timeoutSignal(5000),
      });
      const linkText = await linkRes.text().catch(() => "");
      let linkValue: unknown = null;
      try { linkValue = linkText ? JSON.parse(linkText) : null; } catch { /* رد غير مقروء = ربط غير مؤكد */ }
      linked = linkRes.ok && linkValue === true;
      if (!linked) console.error("[dd-orders] order attach failed with status", linkRes.status);
    } catch (e) {
      console.error("[dd-orders] order attach request failed:", e instanceof Error ? e.message : "unknown");
    }
  }

  // حقول الرد المعروفة بس بتعدي للعميل: أي حقل داخلي جديد في RPC
  // ما يتسربش افتراضيًا لمجرد إنه ظهر في الرد.
  const knownOrder: Record<string, unknown> = {};
  for (const field of ["order_id", "invoice_number", "subtotal", "shipping", "discount", "total", "state", "duplicate"] as const) {
    const v = order[field];
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") knownOrder[field] = v;
  }

  return NextResponse.json({ ok: true, order: knownOrder, linked }, { headers: { "Cache-Control": "no-store" } });
}
