// أسعار السلة الحالية: سعر الموقع الحقيقي لكل نوع في السلة.
// المصدر storefront_prices — نفس اللي صفحة المنتج والسلة والطلب بيقروا منه.
// الهدف: لو عرض بدأ أو خلص والسلة لسه مفتوحة، السلة تتظبط على السعر الحالي
// بدل ما تفضل على السعر اللي كان وقت الإضافة.
import { brand } from "./brand";
import { store } from "./data";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SCHEMA = brand.data.schema;

export async function currentPrices(ids: string[]): Promise<Record<string, number>> {
  const uniq = [...new Set(ids.filter((x) => typeof x === "string" && x.trim()))].slice(0, 60);
  if (!uniq.length) return {};

  if (URL_ && KEY) {
    try {
      const r = await fetch(
        `${URL_}/rest/v1/storefront_prices?select=product_id,site_price&product_id=in.(${uniq.map(encodeURIComponent).join(",")})`,
        { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": SCHEMA }, cache: "no-store" }
      );
      if (r.ok) {
        const rows = (await r.json()) as { product_id: string; site_price: number | string }[];
        const out: Record<string, number> = {};
        for (const x of rows) {
          const v = Number(x.site_price);
          if (Number.isFinite(v) && v >= 0) out[x.product_id] = v;
        }
        return out;
      }
    } catch { /* بنكمل على الكتالوج */ }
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
  const uniq = [...new Set(ids.filter((x) => typeof x === "string" && /^[0-9a-zA-Z-]{1,64}$/.test(x)))].slice(0, 60);
  if (!uniq.length || !URL_ || !KEY) return {};
  try {
    const r = await fetch(
      `${URL_}/rest/v1/storefront_bundles?select=id,price,max_bundles&id=in.(${uniq.map(encodeURIComponent).join(",")})`,
      { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": SCHEMA }, cache: "no-store" }
    );
    if (!r.ok) return {};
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
  } catch { return {}; }
}

// مخزون الأنواع العادية الحالية في السلة: قراءة فقط من نفس مصدر الكتالوج
// (storefront_catalog.stock) اللي صفحة المنتج بتقرأ منه. قبل كده سقف
// الكمية (maxQty) كان بيتجمّد في localStorage وقت الإضافة: منتج كان فاضل
// منه قطعة وبعدين اتوفر، السلة تفضل قافلة عند ١. صفر بيرجع صراحة
// فيتعلم السطر «غير متاح» من غير حذف صامت.
export async function currentVariantStock(ids: string[]): Promise<Record<string, number>> {
  const uniq = [...new Set(ids.filter((x) => typeof x === "string" && x.trim()))].slice(0, 60);
  if (!uniq.length) return {};
  if (URL_ && KEY) {
    try {
      const r = await fetch(
        `${URL_}/rest/v1/storefront_catalog?select=variant_id,stock&variant_id=in.(${uniq.map(encodeURIComponent).join(",")})`,
        { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": SCHEMA }, cache: "no-store" }
      );
      if (r.ok) {
        const rows = (await r.json()) as { variant_id: string; stock: number | string }[];
        const out: Record<string, number> = {};
        for (const x of rows) {
          const v = Number(x.stock);
          if (Number.isFinite(v)) out[x.variant_id] = Math.max(0, Math.floor(v));
        }
        return out;
      }
    } catch { /* بنكمل على الكتالوج */ }
  }
  const list = await store.listProducts({});
  const all: Record<string, number> = {};
  for (const p of list.items) for (const v of p.variants) all[v.id] = Math.max(0, Math.floor(v.stock));
  const out: Record<string, number> = {};
  for (const id of uniq) if (all[id] != null) out[id] = all[id];
  return out;
}
