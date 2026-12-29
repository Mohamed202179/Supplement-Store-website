// سعر الموقع والعروض: قراءة الباكدجات وفحص الكوبون من الدوال الآمنة في سكيما البراند نفسه
// (brand.data.schema)، فكل براند بيقرأ من قاعدة بياناته هو.
// مفيش حساب سعر هنا: الخصم النهائي بيتحسب في قاعدة البيانات وقت الطلب.
import { brand } from "./brand";
import { BUNDLE_ORDER_KEY, parseBundleOrder, sortBundlesByOrder } from "./bundles";
import { displaySize } from "./displayOverrides";
import { localizeFlavor, localizeSizeLabel, normalizeSizeLabel } from "./variantPick";
import type { Lang } from "./types";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const schema = brand.data.schema;

// فشل قراءات الباندلز/العروض بيتدهور برشاقة (القسم بيختفي بدل ما الصفحة
// تقع)، بس ما بيعديش بصمت: باندلز مختفية بسبب عطل لازم تبان في لوج
// الخادم بوسم واضح، مش تتقرأ كأن مفيش باندلز منشورة أصلًا.
const logPricing = (label: string, detail: unknown) =>
  console.error(`[dd-pricing] ${label}:`, detail instanceof Error ? detail.message : detail);

// رفض كوبون صريح من قاعدة البيانات غير عطل عابر (شبكة/مهلة/5xx):
// الأول يمسح الكود المحفوظ، والتاني يخليه ويعرض «جرّب تاني» — عميل
// كوبونه صحيح ما يخسرهوش عشان بطء لحظي (فحص continue11).
export class CouponCheckError extends Error {
  kind: "rejected" | "unavailable";
  constructor(kind: "rejected" | "unavailable", message: string) {
    super(message);
    this.kind = kind;
  }
}
export function couponUnavailable(e: unknown): boolean {
  return e instanceof CouponCheckError && e.kind === "unavailable";
}

function timeoutSignal(ms: number): AbortSignal {
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}

export interface BundlePart {
  product_id: string; name: string; qty: number;
  price?: number | string; image_url: string | null;
  // خصم المنتج جوه الباكدج بالجنيه (من الـ POS). مش موجود على الباكدجات القديمة = صفر.
  discount?: number | string;
  // سعر السطر بعد خصمه، بترجع من الـview كمان (net) لو موجودة.
  net?: number | string;
  // السعر الأصلي للمنتج نفسه (compareAt) اللي بياخده من عرض المتجر — بيتحسب وقت
  // العرض من غير ما يتكتب في صفوف الباكدج، فبيشتغل على كل الباكدجات القديمة كمان.
  compare_at?: number | null;
  // slug صفحة المنتج (group_id ?? variant_id) بيتحسب وقت العرض من نفس
  // استعلام withCompareAt، عشان مكوّن الباندل يربط لصفحة منتجه مباشرة.
  slug?: string;
  // حجم/نكهة/حصص النوع المختار جوه الباندل، بيتحسبوا وقت العرض من نفس
  // استعلام الكتالوج (storefront_catalog + حقائق النوع) من غير SQL جديد،
  // عشان العميل يعرف سعر المكوّن ده بتاع أنهي حجم. غايبين = ما يتعرضش حاجة.
  size?: string;
  flavor?: string;
  servings?: string;
}

// سطر تعريف مكوّن الباندل: نكهة · حجم · حصص (اللي موجود بس، من غير تخمين)،
 // بلغة الصفحة: الحصص كانت بتطلع رقم عاري («300 g · 60») والنكهة/الحجم
 // بالإنجليزية في العربي (فحص 2026-12-28). الرقم العاري بيتسمى حصص،
 // والقيمة اللي فيها وحدة أصلًا بتتعرب زي الحجم.
export function bundlePartMeta(it: BundlePart, lang: Lang = "en"): string {
  const parts: string[] = [];
  const flavor = (it.flavor ?? "").trim();
  if (flavor && !it.name.toLowerCase().includes(flavor.toLowerCase())) parts.push(localizeFlavor(flavor, lang));
  const size = normalizeSizeLabel((it.size ?? "").trim());
  if (size) parts.push(localizeSizeLabel(size, lang));
  const servings = (it.servings ?? "").trim();
  if (servings && !size.toLowerCase().includes(servings.toLowerCase())) {
    parts.push(/^\d+(\.\d+)?$/.test(servings)
      ? localizeSizeLabel(`${servings} servings`, lang)
      : localizeSizeLabel(servings, lang));
  }
  return parts.join(" · ");
}
export interface BundleImage { image_url: string; is_main: boolean }
export interface SiteBundle {
  id: string; name_ar: string; name_en: string;
  description_ar?: string | null; description_en?: string | null;
  // الصورة الأساسية اللي الكروت وصفحة الباندل بتفتح بيها (الصورة اللي المالك علّمها أساسية).
  image_url: string | null;
  // كل صور الباندل بترتيبها (sql/24_web_bundles_pos.sql). الأولى أساسية لو مفيش تعليم.
  images?: BundleImage[];
  price: number | string; items: BundlePart[];
  // أقصى عدد باندلات متاح من مخزون المكوّنات. صفر = واحد من المنتجات مش متاح.
  max_bundles?: number | string;
}

// كل صور الباندل بترتيبها، والأساسية الأول. بترجع الصورة الواحدة القديمة لو مفيش جدول صور.
export function bundleImages(b: SiteBundle): string[] {
  const list = (b.images ?? []).map((i) => i.image_url).filter(Boolean);
  const main = b.image_url || "";
  if (list.length === 0) return main ? [main] : [];
  const ordered = main && list.includes(main) ? [main, ...list.filter((u) => u !== main)] : list;
  return ordered;
}

// سعر السطر اللي بيتشطب: سعر المنتج الأصلي (compareAt) لو أعلى من سعر السطر
// جوه الباكدج، وإلا سعر السطر نفسه. كده العميل بيشوف الأصل الحقيقي وبعده سعر الباكدج.
export function bundleLineStruck(it: BundlePart): number {
  const qty = Number(it.qty ?? 0);
  const line = Number(it.price ?? 0) * qty;
  const cmp = Number(it.compare_at ?? 0);
  return cmp > 0 && cmp * qty > line ? cmp * qty : line;
}

// مجموع الأسعار الأصلية للمنتجات (قبل خصم الباكدج) — بيستخدم في الإجمالي المشطوب
// وفي نسبة «وفّر»، فالأرقام كلها بتتجمّع بنفس الطريقة.
export function bundlePartsValue(b: SiteBundle): number {
  return b.items.reduce((s, i) => s + bundleLineStruck(i), 0);
}

export function bundleSaving(b: SiteBundle): number {
  return Math.max(0, bundlePartsValue(b) - Number(b.price));
}

// عدد الباندلات المتاح من المخزون. لو القاعدة لسه ما اشتغلتش عليها sql/24
// (مفيش عمود max_bundles) بنعتبره متاح وما بنمنعش البيع: قاعدة البيانات نفسها
// بترفض الطلب لو أي منتج جواه مش متوفر، ودي الحماية الحقيقية.
export function bundleAvailable(b: SiteBundle): number {
  if (b.max_bundles === null || b.max_bundles === undefined) return Number.POSITIVE_INFINITY;
  const n = Number(b.max_bundles);
  return Number.isFinite(n) && n > 0 ? Math.min(10, Math.floor(n)) : 0; // سقف العرض: العدد الدقيق ما يخرجش للعميل (continue20)
}

// ttl بالثواني: 0 = من غير كاش (صفحات الباكدج، عشان السعر والمخزون قبل الشراء).
// الرئيسية بتقرأ بـttl قصير عشان تفضل ISR على الحافة ومتتبنيش من الأول كل زيارة.
// ترتيب المالك اليدوي (ui_bundles_order): قايمة IDs في إعدادات الموقع.
// لو المفتاح مش موجود أو فاضي، الترتيب بيفضل بالسعر زي الأصل.
async function loadBundleOrder(ttl = 0): Promise<string[]> {
  if (!URL_ || !KEY) return [];
  try {
    const r = await fetch(`${URL_}/rest/v1/storefront_settings?select=key,value&key=eq.${BUNDLE_ORDER_KEY}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": schema },
      ...(ttl > 0 ? { next: { revalidate: ttl } } : { cache: "no-store" as const }),
      signal: timeoutSignal(8000),
    });
    if (!r.ok) { logPricing("bundle order read failed with status", r.status); return []; }
    const rows = (await r.json()) as { key: string; value: string | null }[];
    return parseBundleOrder(rows?.[0]?.value ?? "");
  } catch (e) { logPricing("bundle order request failed", e); return []; }
}

// بنجيب السعر الأصلي (compareAt) لكل منتج في الباكدجات من نفس مصادر المتجر:
// storefront_prices (base_price وقت ما on_offer) + storefront_catalog (ربط المجموعة بالنوع).
// نفس منطق كارت المنتج: النوع الأرخص هو اللي سعره معروض، فبناخد سعره الأصلي.
async function withCompareAt(bundles: SiteBundle[], ttl = 0): Promise<SiteBundle[]> {
  if (!URL_ || !KEY || bundles.length === 0) return bundles;
  const ids = new Set<string>();
  for (const b of bundles) for (const i of b.items ?? []) if (i.product_id) ids.add(i.product_id);
  if (ids.size === 0) return bundles;
  const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": schema };
  const get = (q: string) => fetch(`${URL_}/rest/v1/${q}`, { headers, ...(ttl > 0 ? { next: { revalidate: ttl } } : { cache: "no-store" as const }), signal: timeoutSignal(8000) });
  try {
    const idList = [...ids].map(encodeURIComponent).join(",");
    const [cr, pr] = await Promise.all([
      get(`storefront_catalog?select=group_id,variant_id,price,size,flavor&variant_id=in.(${idList})`),
      get(`storefront_prices?select=product_id,base_price,site_price,on_offer&product_id=in.(${idList})`),
    ]);
    if (!cr.ok || !pr.ok) {
      logPricing("bundle compare-at read failed with status", `${cr.status}/${pr.status}`);
      return bundles;
    }
    const cat = (await cr.json()) as { group_id?: string; variant_id: string; price?: number | string; size?: string | null; flavor?: string | null }[];
    const variantOf = new Map(cat.map((r) => [r.variant_id, r]));
    // حصص كل نوع مكوّن من نفس view حقائق النوع اللي صفحة المنتج بتقرأ منه،
    // قراءة فقط. لو الـview مش موجودة على البراند بنكمل من غير حصص.
    const servingsOf = new Map<string, string>();
    try {
      const fr = await get(`storefront_product_variant_facts?select=variant_id,servings&variant_id=in.(${[...ids].map(encodeURIComponent).join(",")})`);
      if (fr.ok) {
        const facts = (await fr.json()) as { variant_id: string; servings?: string | null }[];
        for (const f of facts) if (f.servings?.trim()) servingsOf.set(f.variant_id, f.servings.trim());
      } else {
        logPricing("bundle servings read failed with status", fr.status);
      }
    } catch (e) { logPricing("bundle servings request failed", e); }
    const prc = (await pr.json()) as { product_id: string; base_price?: number | string; site_price?: number | string; on_offer?: boolean }[];
    const priceOf = new Map(prc.map((r) => [r.product_id, r]));
    // خريطة النوع لمجموعته لslug صفحة المنتج بس. السعر المشطوب لازم ييجي
    // من صف النوع المكوّن نفسه، مش أرخص نوع في مجموعته: أرخص نوع ممكن
    // يكون حجمًا تاني بعرض تاني، فالمشطوب كان يصنع توفيرًا وهميًا أو
    // يخفي خصم المكوّن الحقيقي (فحص continue18).
    const groupOf = new Map<string, string>();
    for (const r of cat) groupOf.set(r.variant_id, r.group_id ?? r.variant_id);
    return bundles.map((b) => ({
      ...b,
      items: (b.items ?? []).map((i) => {
        const slug = groupOf.get(i.product_id);
        const variant = variantOf.get(i.product_id);
        const ownPrice = priceOf.get(i.product_id);
        const base = ownPrice?.on_offer ? Number(ownPrice.base_price ?? variant?.price ?? 0) || null : null;
        const size = variant ? displaySize(slug ?? i.product_id, (variant.size ?? "").trim()) : "";
        const flavor = (variant?.flavor ?? "").trim();
        const servings = servingsOf.get(i.product_id) ?? "";
        return { ...i, ...(slug ? { slug } : {}), ...(base && base > 0 ? { compare_at: base } : {}), ...(size ? { size } : {}), ...(flavor ? { flavor } : {}), ...(servings ? { servings } : {}) };
      }),
    }));
  } catch (e) { logPricing("bundle compare-at request failed", e); return bundles; }
}

export async function loadBundles(ttl = 0): Promise<SiteBundle[]> {
  if (!URL_ || !KEY) return [];
  try {
    const [r, order] = await Promise.all([
      fetch(`${URL_}/rest/v1/storefront_bundles?select=*&order=price.asc`, {
        headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": schema },
        ...(ttl > 0 ? { next: { revalidate: ttl } } : { cache: "no-store" as const }),
        signal: timeoutSignal(8000),
      }),
      loadBundleOrder(ttl),
    ]);
    if (!r.ok) { logPricing("bundles read failed with status", r.status); return []; }
    const rows = (await r.json()) as SiteBundle[];
    const live = rows.filter((b) => Array.isArray(b.items) && b.items.length > 0);
    // قرار محمد 2026-12-29: النافد آخر حاجة في أي قائمة — الباندل اللي
    // مكوّن منه نافد (max_bundles صفر) بيروح آخر قائمة الباندلات وكاروسيل
    // الرئيسية، وترتيب المالك اليدوي بيشتغل جوه كل مجموعة زي ما هو.
    const ordered = sortBundlesByOrder(live, order)
      .map((b, i) => ({ b, i }))
      .sort((a, b) => (bundleAvailable(a.b) > 0 ? 0 : 1) - (bundleAvailable(b.b) > 0 ? 0 : 1) || a.i - b.i)
      .map(({ b }) => b);
    return withCompareAt(ordered, ttl);
  } catch (e) { logPricing("bundles request failed", e); return []; }
}

export async function loadBundle(id: string): Promise<SiteBundle | null> {
  if (!URL_ || !KEY || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const r = await fetch(`${URL_}/rest/v1/storefront_bundles?id=eq.${id.toLowerCase()}&select=*`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": schema },
      cache: "no-store",
      signal: timeoutSignal(8000),
    });
    if (!r.ok) { logPricing("bundle read failed with status", r.status); return null; }
    const rows = (await r.json()) as SiteBundle[];
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const [one] = await withCompareAt(rows, 0);
    return one ?? null;
  } catch (e) { logPricing("bundle request failed", e); return null; }
}

// بيرجع الخصم، أو بيرمي رسالة الخطأ العربي اللي جاية من قاعدة البيانات.
export async function checkCoupon(code: string, subtotal: number): Promise<{ code: string; discount: number }> {
  if (!URL_ || !KEY) throw new CouponCheckError("unavailable", "إعدادات المتجر غير مكتملة");
  let r: Response;
  try {
    r = await fetch(`${URL_}/rest/v1/rpc/web_coupon_check`, {
      method: "POST",
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", "Accept-Profile": schema, "Content-Profile": schema },
      body: JSON.stringify({ p_code: code.trim().toUpperCase(), p_subtotal: subtotal }),
      signal: timeoutSignal(10000),
    });
  } catch {
    throw new CouponCheckError("unavailable", "مش قادرين نتحقق من الكوبون دلوقتي، جرّب تاني");
  }
  const j: any = await r.json().catch(() => null);
  if (!r.ok || !j) {
    // رفض صريح من الدالة (400 برسالة) غير عطل خادم/رد مشوّه.
    if (r.status === 400 && typeof j?.message === "string" && j.message) {
      throw new CouponCheckError("rejected", j.message);
    }
    throw new CouponCheckError("unavailable", "مش قادرين نتحقق من الكوبون دلوقتي، جرّب تاني");
  }
  // رد شاذ (خصم سالب/NaN/أكبر من المجموع) ما يتعرضش خصمًا غريبًا على
  // العميل؛ بيترفض كخطأ كوبون عادي والسيرفر بيحسب النهائي عند الطلب.
  const discount = Number(j.discount ?? 0);
  if (!Number.isFinite(discount) || discount < 0 || discount > Math.max(0, subtotal)) {
    throw new CouponCheckError("rejected", "الكوبون غير صحيح");
  }
  return { code: String(j.code ?? code), discount };
}

// فحص وجود/صلاحية كوبون الترحيب بس، من غير حد أدنى مصطنع: الفحص القديم
// بمجموع ثابت ١٠٠٠ كان بيخفي النافذة/الكود لو الكوبون حدّه الأدنى أكبر
// من ١٠٠٠، ونسبة كوبون المبلغ الثابت كانت بتتحسب من ١٠٠٠ غلط. هنا
// بنفحص بمجموع كبير عمليًا فوق أي حد أدنى معقول عشان نسأل «الكوبون شغال
// ولا لأ» بس، والنسبة المعروضة بتفضل من إعدادات محمد كما هي — مش مشتقة
// من خصم على مجموع وهمي. الخصم الحقيقي بيتحسب في قاعدة البيانات عند
// الطلب على مجموع العميل الفعلي.
export async function probeCoupon(code: string): Promise<{ code: string }> {
  const c = await checkCoupon(code, 1000000);
  return { code: c.code };
}

// هل فيه باكدجات منشورة؟ بيتسأل عنه الهيدر عشان لينك «الباكدجات» مايظهرش لصفحة فاضية.
// كاش 5 دقايق كفاية لينك في القايمة؛ صفحات الباكدج نفسها بتقرا من غير كاش.
export async function hasBundles(): Promise<boolean> {
  if (!URL_ || !KEY) return false;
  try {
    const r = await fetch(`${URL_}/rest/v1/storefront_bundles?select=id&limit=1`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": schema },
      next: { revalidate: 300 },
      signal: timeoutSignal(8000),
    });
    if (!r.ok) { logPricing("hasBundles read failed with status", r.status); return false; }
    const rows = (await r.json()) as unknown[];
    return Array.isArray(rows) && rows.length > 0;
  } catch (e) { logPricing("hasBundles request failed", e); return false; }
}
