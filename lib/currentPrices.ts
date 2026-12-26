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
