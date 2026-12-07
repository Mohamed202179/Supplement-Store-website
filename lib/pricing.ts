// سعر الموقع والعروض: قراءة الباكدجات وفحص الكوبون من الدوال الآمنة في سكيما البراند نفسه
// (brand.data.schema)، فكل براند بيقرأ من قاعدة بياناته هو.
// مفيش حساب سعر هنا: الخصم النهائي بيتحسب في قاعدة البيانات وقت الطلب.
import { brand } from "./brand";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const schema = brand.data.schema;

export interface BundlePart { product_id: string; name: string; qty: number; image_url: string | null }
export interface SiteBundle {
  id: string; name_ar: string; name_en: string; image_url: string | null;
  price: number | string; items: BundlePart[];
}

export async function loadBundles(): Promise<SiteBundle[]> {
  if (!URL_ || !KEY) return [];
  try {
    const r = await fetch(`${URL_}/rest/v1/storefront_bundles?select=*&order=price.asc`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": schema },
      next: { revalidate: 60 },
    });
    if (!r.ok) return [];
    const rows = (await r.json()) as SiteBundle[];
    return rows.filter((b) => Array.isArray(b.items) && b.items.length > 0);
  } catch { return []; }
}

// بيرجع الخصم، أو بيرمي رسالة الخطأ العربي اللي جاية من قاعدة البيانات.
export async function checkCoupon(code: string, subtotal: number): Promise<{ code: string; discount: number }> {
  if (!URL_ || !KEY) throw new Error("إعدادات المتجر غير مكتملة");
  const r = await fetch(`${URL_}/rest/v1/rpc/web_coupon_check`, {
    method: "POST",
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", "Accept-Profile": schema, "Content-Profile": schema },
    body: JSON.stringify({ p_code: code.trim().toUpperCase(), p_subtotal: subtotal }),
  });
  const j: any = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(j?.message || "الكوبون غير صحيح");
  return { code: String(j.code ?? code), discount: Number(j.discount ?? 0) };
}
