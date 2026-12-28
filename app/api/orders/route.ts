import { NextRequest, NextResponse } from "next/server";
import { brand } from "@/lib/brand";
import { localizeStoreError } from "@/lib/errorMessages";
import type { Lang } from "@/lib/types";

// Places a storefront order through <brand schema>.web_place_order (brand.data.schema).
// The browser never sends prices: the function reads them from products, locks the rows,
// checks stock and writes the POS sale. The client only sends product ids and quantities.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

type Item = { product_id: string; qty: number };

export async function POST(req: NextRequest) {
  // رسالة الخطأ بلغة صفحة العميل (body.lang): العربي زي ما هو بالحرف،
  // والإنجليزي من خريطة الرسائل المعروفة، وغير المعروف رسالة عامة —
  // نص قاعدة البيانات الخام ما بيعديش للعميل. عرض بس، الحساب زي ما هو.
  // (محلية جوه الطلب نفسه، مش متغير عام يتلخبط بين طلبين متوازيين.)
  let reqLang: Lang = "ar";
  const fail = (message: string, status = 400) =>
    NextResponse.json({ ok: false, error: localizeStoreError(message, reqLang, "order") }, { status, headers: { "Cache-Control": "no-store" } });
  if (!URL_ || !KEY) return fail("إعدادات المتجر غير مكتملة على السيرفر", 500);
  // طلب الشراء من نفس الموقع بس: Origin غريب = رفض (حماية CSRF للمتصفح).
  const origin = req.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== req.headers.get("host")) return fail("طلب غير صالح", 403); }
    catch { return fail("طلب غير صالح", 403); }
  }

  // الطلب بيقبل زائر: لو مفيش توكن عميل، النداء بيتعمل بمفتاح الموقع العام
  // (نفس اللي المتصفح بيستخدمه)، وقاعدة البيانات هي اللي بتحمي السعر والمخزون.
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const auth = token.split(".").length === 3 ? token : KEY;

  let body: any;
  try { body = await req.json(); } catch { return fail("طلب غير صالح"); }
  reqLang = body?.lang === "en" ? "en" : "ar";

  const key = typeof body?.idempotency_key === "string" ? body.idempotency_key.trim() : "";
  if (key.length < 8 || key.length > 128) return fail("مفتاح الطلب غير صحيح");

  const rawItems: any[] = Array.isArray(body?.items) ? body.items : [];
  if (rawItems.length > 50) return fail("عدد الأصناف كبير");
  const items: Item[] = rawItems
    .map((i) => ({ product_id: String(i?.product_id ?? ""), qty: Number(i?.qty) }))
    .filter((i) => /^[0-9a-f-]{36}$/i.test(i.product_id) && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 20);
  // الباكدجات بتيجي كبنود لوحدها
  const rawBundles: any[] = Array.isArray(body?.bundles) ? body.bundles : [];
  if (rawBundles.length > 20) return fail("عدد الأصناف كبير");
  const bundles = rawBundles
    .map((b) => ({ bundle_id: String(b?.bundle_id ?? ""), qty: Number(b?.qty) }))
    .filter((b) => /^[0-9a-f-]{36}$/i.test(b.bundle_id) && Number.isInteger(b.qty) && b.qty > 0 && b.qty <= 10);
  if (items.length === 0 && bundles.length === 0) return fail("السلة فاضية");
  if (items.length !== rawItems.length || bundles.length !== rawBundles.length) return fail("كمية غير صحيحة");

  const method = String(body?.payment_method ?? "");
  if (!["instapay", "vodafone_cash", "cod"].includes(method)) return fail("اختار طريقة الدفع");

  const customer = {
    name: String(body?.customer?.name ?? "").slice(0, 120),
    phone: String(body?.customer?.phone ?? "").slice(0, 20),
    governorate: String(body?.customer?.governorate ?? "").slice(0, 60),
    city: String(body?.customer?.city ?? "").slice(0, 60),
    address: String(body?.customer?.address ?? "").slice(0, 400),
    notes: String(body?.customer?.notes ?? "").slice(0, 400),
  };

  // نفس فحص قاعدة البيانات، بس بدري وبرسالة واضحة قبل ما نناديها.
  const phoneDigits = customer.phone.replace(/\D/g, "");
  if (customer.name.trim().length < 3) return fail("اكتب الاسم بالكامل");
  if (phoneDigits.length < 10 || phoneDigits.length > 15) return fail("رقم الموبايل غير صحيح");
  if (!customer.governorate.trim()) return fail("اختار المحافظة");
  if (customer.address.trim().length < 6) return fail("اكتب العنوان بالتفصيل");

  const payload = {
    p_key: key,
    p_customer: customer,
    p_items: items,
    p_payment_method: method,
    p_payment_reference: typeof body?.payment_reference === "string" ? body.payment_reference.slice(0, 120) : null,
    p_coupon: typeof body?.coupon === "string" && body.coupon.trim() ? body.coupon.trim().toUpperCase().slice(0, 40) : null,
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
    });
  } catch {
    return fail("مش قادرين نوصل للسيرفر، جرّب تاني", 502);
  }

  const text = await res.text();
  if (!res.ok) {
    let message = "مش قادرين نسجّل الطلب، جرّب تاني";
    try {
      const j = JSON.parse(text);
      if (typeof j?.message === "string" && j.message.trim()) message = j.message.trim();
    } catch { /* keep default */ }
    return fail(message, res.status === 400 || res.status === 409 ? 400 : 502);
  }

  let order: any;
  try { order = JSON.parse(text); } catch { return fail("رد غير متوقع من السيرفر", 502); }

  // ربط الطلب بالعميل. لو الدالة لسه مش موجودة الطلب نفسه متم وبنسيبه من غير ربط.
  if (order?.order_id && auth !== KEY) {
    try {
      await fetch(`${URL_}/rest/v1/rpc/web_customer_attach_order`, {
        method: "POST",
        headers: {
          apikey: KEY, Authorization: `Bearer ${auth}`, "Content-Type": "application/json",
          "Accept-Profile": brand.data.schema, "Content-Profile": brand.data.schema,
        },
        body: JSON.stringify({ p_order_id: order.order_id, p_key: key }),
        cache: "no-store",
      });
    } catch { /* keep the order, just not linked */ }
  }

  return NextResponse.json({ ok: true, order }, { headers: { "Cache-Control": "no-store" } });
}
