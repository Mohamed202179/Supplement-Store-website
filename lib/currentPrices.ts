// أسعار السلة الحالية: سعر الموقع الحقيقي لكل نوع في السلة.
// المصدر storefront_prices — نفس اللي صفحة المنتج والسلة والطلب بيقروا منه.
// الهدف: لو عرض بدأ أو خلص والسلة لسه مفتوحة، السلة تتظبط على السعر الحالي
// بدل ما تفضل على السعر اللي كان وقت الإضافة.
import { brand } from "./brand";
import { store } from "./data";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SCHEMA = brand.data.schema;

// معرّفات السلة UUIDات: أي معرّف شكله غير كده بيترمي قبل ما يدخل قائمة
// in.(...) في PostgREST، ففاصلة/قوس في معرّف مزيّف ما يكسرش الاستعلام.
const validId = (x: string) => /^[0-9a-zA-Z_-]{1,64}$/.test(x);
const uniqIds = (ids: string[]) => [...new Set(ids.filter((x) => typeof x === "string" && validId(x)))].slice(0, 50);

// مهلة قراءات الأسعار: تعليق قاعدة البيانات ما يعلّقش تحديث السلة.
function timeoutSignal(ms: number): AbortSignal {
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}

export async function currentPrices(ids: string[]): Promise<Record<string, number>> {
  const uniq = uniqIds(ids);
  if (!uniq.length) return {};

  if (URL_ && KEY) {
    // قاعدة بيانات متصلة وفشل القراءة = خطأ صريح بيتلوّج وبيترمي، عشان
    // cart-prices يرد ok:false والسلة تفضل على سعرها وتعيد المحاولة —
    // بدل الرجوع لأسعار كتالوج قديمة تتقدّم كأنها الحالية.
    let r: Response;
    try {
      r = await fetch(
        `${URL_}/rest/v1/storefront_prices?select=product_id,site_price&product_id=in.(${uniq.map(encodeURIComponent).join(",")})`,
        { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": SCHEMA }, cache: "no-store", signal: timeoutSignal(8000) }
      );
    } catch (e) {
      console.error("[dd-cart-prices] storefront_prices request failed:", e instanceof Error ? e.message : "unknown");
      throw e;
    }
    if (!r.ok) {
      console.error("[dd-cart-prices] storefront_prices read failed with status", r.status);
      throw new Error(`storefront_prices read failed ${r.status}`);
    }
    const rows = (await r.json()) as { product_id: string; site_price: number | string }[];
    const out: Record<string, number> = {};
    for (const x of rows) {
      const v = Number(x.site_price);
      if (Number.isFinite(v) && v >= 0) out[x.product_id] = v;
    }
    return out;
  }

  // بريفيو محلي (مفيش قاعدة بيانات): أسعار الكتالوج الموك.
  const list = await store.listProducts({});
  const all: Record<string, number> = {};
  for (const p of list.items) for (const v of p.variants) all[v.id] = v.price;
  const out: Record<string, number> = {};
  for (const id of uniq) if (all[id] != null) out[id] = all[id];
  return out;
}

export interface BundlePrice { price: number; max?: number }

// أسعار الباندلز الحالية في السلة: نفس مصدر صفحة الباندل (storefront_bundles)
// قراءة فقط. قبل كده سعر الباندل كان بيتجمّد وقت الإضافة ويفضل في
// localStorage، فلو السعر اتغير من الأدمن العميل يشوف إجمالي قديم لحد ما
// الطلب يتحسب بسعر مختلف. باندل اختفى من الـview مش بيرجع هنا والسلة
// بتسيبه زي ما هو (قرار إزالته للمالك، مش هنا).
export async function currentBundles(ids: string[]): Promise<Record<string, BundlePrice>> {
  const uniq = uniqIds(ids);
  if (!uniq.length || !URL_ || !KEY) return {};
  try {
    const r = await fetch(
      `${URL_}/rest/v1/storefront_bundles?select=id,price,max_bundles&id=in.(${uniq.map(encodeURIComponent).join(",")})`,
      { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": SCHEMA }, cache: "no-store", signal: timeoutSignal(8000) }
    );
    if (!r.ok) {
      console.error("[dd-cart-prices] storefront_bundles read failed with status", r.status);
      throw new Error(`storefront_bundles read failed ${r.status}`);
    }
    const rows = (await r.json()) as { id: string; price: number | string; max_bundles?: number | string | null }[];
    const out: Record<string, BundlePrice> = {};
    for (const x of rows) {
      const v = Number(x.price);
      if (!Number.isFinite(v) || v < 0) continue;
      const m = x.max_bundles == null ? NaN : Number(x.max_bundles);
      // صفر بيرجع صراحة: باندل بقى غير متاح يتعلم في السلة «غير متاح»
      // بدل ما يفضل على سقف قديم والرفض يظهر عند تأكيد الطلب بس.
      // الحذف نفسه مش هنا — قرار المالك، مفيش حذف صامت.
      out[x.id] = { price: v, ...(Number.isInteger(m) && m >= 0 ? { max: Math.min(m, 20) } : {}) };
    }
    return out;
  } catch (e) {
    // فشل صريح (بيتلوّج وبيترمي) بدل {} بتتقرأ «مفيش تحديث» — نفس منطق الأسعار.
    if (!(e instanceof Error) || !e.message.startsWith("storefront_bundles read failed")) {
      console.error("[dd-cart-prices] storefront_bundles request failed:", e instanceof Error ? e.message : "unknown");
    }
    throw e;
  }
}

// مخزون الأنواع العادية الحالية في السلة: قراءة فقط من نفس مصدر الكتالوج
// (storefront_catalog.stock) اللي صفحة المنتج بتقرأ منه. قبل كده سقف
// الكمية (maxQty) كان بيتجمّد في localStorage وقت الإضافة: منتج كان فاضل
// منه قطعة وبعدين اتوفر، السلة تفضل قافلة عند ١. صفر بيرجع صراحة
// فيتعلم السطر «غير متاح» من غير حذف صامت.
export async function currentVariantStock(ids: string[]): Promise<Record<string, number>> {
  const uniq = uniqIds(ids);
  if (!uniq.length) return {};
  if (URL_ && KEY) {
    // نفس منطق الأسعار: فشل القراءة مع قاعدة متصلة خطأ صريح، مش رجوع
    // صامت لكتالوج ممكن يكون قديم.
    let r: Response;
    try {
      r = await fetch(
        `${URL_}/rest/v1/storefront_catalog?select=variant_id,stock&variant_id=in.(${uniq.map(encodeURIComponent).join(",")})`,
        { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": SCHEMA }, cache: "no-store", signal: timeoutSignal(8000) }
      );
    } catch (e) {
      console.error("[dd-cart-prices] storefront_catalog stock request failed:", e instanceof Error ? e.message : "unknown");
      throw e;
    }
    if (!r.ok) {
      console.error("[dd-cart-prices] storefront_catalog stock read failed with status", r.status);
      throw new Error(`storefront_catalog stock read failed ${r.status}`);
    }
    const rows = (await r.json()) as { variant_id: string; stock: number | string }[];
    const out: Record<string, number> = {};
    for (const x of rows) {
      const v = Number(x.stock);
      if (Number.isFinite(v)) out[x.variant_id] = Math.min(20, Math.max(0, Math.floor(v))); // سقف سلة العميل، المخزون الدقيق ما يخرجش (continue20)
    }
    return out;
  }
  const list = await store.listProducts({});
  const all: Record<string, number> = {};
  for (const p of list.items) for (const v of p.variants) all[v.id] = Math.min(20, Math.max(0, Math.floor(v.stock)));
  const out: Record<string, number> = {};
  for (const id of uniq) if (all[id] != null) out[id] = all[id];
  return out;
}
