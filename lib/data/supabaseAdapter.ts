// Read-only catalog from the brand's POS schema through the two anon-safe views (see sql/01_storefront_read_views.sql).
// No supabase-js: plain PostgREST over fetch, server side only. Anon key is public by design; it can only read the views.
import { cache } from "react";
import type { StoreAdapter } from "./adapter";
import type { Category, L10n, ListQuery, Product, Variant } from "../types";
import { brand } from "../brand";
import { listFrom, relatedFrom, suggestFrom } from "./query";
import { categoryNameAr, displayBrand, displaySize, productOverride } from "../displayOverrides";

type Row = { variant_id: string; group_id: string | null; product_name: string; flavor: string | null; size: string | null; brand: string | null; category_id: string | null; price: number | string; stock: number | string; image_url: string | null; created_at: string };
type CatRow = { id: string; name: string; image_url: string | null };
// الأكثر مبيعًا آخر ٣٠ يوم (sql/33_storefront_bestsellers.sql). view قراءة بس،
// مفتاحها product_id = نفس variant_id بتاع الكتالوج.
type BestRow = { product_id: string; sold_30d: number | string };
// ترتيب الأكثر مبيعًا آخر ٣٠ يوم من غير أرقام (sql/34_storefront_bestsellers_rank.sql):
// product_id + rank بس، فكميات البيع نفسها ما بتخرجش من السيرفر.
type BestRankRow = { product_id: string; rank: number | string };
type PriceRow = { product_id: string; base_price: number | string; site_price: number | string; on_offer: boolean };
// صور المنتجات الزيادة (sql/17_web_product_images.sql). الأساسية الأول وبعدها الترتيب.
type ImgRow = { product_id: string; image_url: string; position: number | string; is_main: boolean };
// صور كل نوع على حدة (sql/22_web_variant_images.sql). مفتاحها variant_id.
type VImgRow = { variant_id: string; image_url: string; position: number | string; is_main: boolean };
// محتوى المنتج (supabase/migrations/0003_web_product_content.sql في ريبو الـPOS).
// مفتاحه نفس مفتاح المنتج: المجموعة لو المنتج جوه مجموعة. لو الملف لسه ما
// اتشغّلش على البراند، القراءة بتفشل بهدوء والصفحة بتكمل زي دلوقتي.
type ContentRow = {
  product_id: string;
  description_ar: string | null; description_en: string | null;
  benefits_ar: string | null; benefits_en: string | null;
  ingredients_ar: string | null; ingredients_en: string | null;
  usage_ar: string | null; usage_en: string | null;
  // حقل التحذيرات من محتوى الموقع (web_product_content). لو غايب،
  // select=* بيرجّع الصف من غيره والقسم ما بيظهرش — من غير كسر.
  warnings_ar?: string | null; warnings_en?: string | null;
  goals_ar: string | null; goals_en: string | null;
};

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// مدة كاش القراءة بالثواني. القوايم 60 ثانية، وصفحة المنتج 5 ثواني عشان أي
// صورة أو سعر بيتغيّر من الـPOS يظهر على المتجر في ثواني من غير hard refresh —
// ومن غير ما نقرأ من القاعدة في كل زيارة (الصفحة نفسها بتتقدم من كاش ISR).
async function rest<T>(path: string, ttl = 60): Promise<T> {
  if (!URL_ || !KEY) throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY missing");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  let r: Response;
  try {
    r = await fetch(`${URL_}/rest/v1/${path}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": brand.data.schema },
      next: { revalidate: ttl },
      signal: ctrl.signal,
    });
  } finally { clearTimeout(timer); }
  if (!r.ok) throw new Error(`catalog read failed ${r.status}`);
  return r.json();
}

// ترقيم صفحات بترتيب ثابت: سقف PostgREST أو limit ثابت كان ممكن يخفي
// أقدم المنتجات/الأسعار/الصور بصمت أول ما الكتالوج يكبر. بنقرأ لحد صفحة
// ناقصة، ولو وصلنا لحد أمان عالي بنسجّل في لوج الخادم بدل الصمت.
async function restPaged<T>(path: string, ttl = 60, pageSize = 1000): Promise<T[]> {
  const out: T[] = [];
  for (let offset = 0; offset < 50000; offset += pageSize) {
    const sep = path.includes("?") ? "&" : "?";
    const page = await rest<T[]>(`${path}${sep}limit=${pageSize}&offset=${offset}`, ttl);
    out.push(...page);
    if (page.length < pageSize) return out;
  }
  console.error(`[dd-catalog] paged read hit safety cap for ${path}; catalog may be truncated`);
  return out;
}

const tints = ["#e11d48", "#2563eb", "#ea580c", "#7c3aed", "#0d9488", "#ca8a04", "#dc2626", "#475569"];

// قراءات اختيارية بتتدهور برشاقة (الصفحة بتكمل من غيرها)، بس الفشل ما
// بيعديش بصمت: فشل الأسعار مثلًا بيعرّض سعر القائمة بدل سعر الموقع،
// وفشل المحتوى بيخفي تحذيرات منتج — لازم يبان في لوج الخادم بوسم واضح
// عشان محمد يعرف إن اللي العميل شايفه ناقص، مش يفتكره الوضع الطبيعي.
const loggedEmpty = (label: string) => (e: unknown): never[] => {
  console.error(`[dd-catalog] ${label} read failed; continuing without it:`, e instanceof Error ? e.message : "unknown");
  return [];
};

// قيم الكتالوج بترجع من قاعدة البراند وممكن تكون null أو مش رقم (منتج من غير سعر أو مخزون).
// بنظّفها هنا مرة واحدة، فالصفحات بتشتغل على قيم مضمونة.
const numOr = (v: number | string | null | undefined) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const textOr = (v: string | null | undefined) => v ?? "";
const clean = (v: string | null | undefined) => (v ?? "").trim();
// نص بلغتين: اللي مكتوب، ولو التانية فاضية بيتعرض نفس النص — بدل قسم فاضي
// على الزائر اللي لغة واجهته هي التانية (الترجمة بتحصل وقت الحفظ في الـPOS).
const l10n = (ar: string | null | undefined, en: string | null | undefined): L10n => {
  const a = clean(ar), e = clean(en);
  return { ar: a || e, en: e || a };
};
// قايمة سطور (الفوائد/الأهداف): سطر لكل عنصر في اللغتين، وبيتقابلوا بالترتيب.
const lines = (ar: string | null | undefined, en: string | null | undefined): L10n[] => {
  const a = clean(ar).split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const e = clean(en).split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const left = a.length ? a : e, right = e.length ? e : a;
  // سطر ناقص في لغة يرجع لسطر اللغة التانية في نفس الموضع بدل فراغ.
  return Array.from({ length: Math.max(left.length, right.length) }, (_, i) => ({ ar: left[i] || right[i] || "", en: right[i] || left[i] || "" }));
};

// بناء الكتالوج مرة واحدة في الرندر: محتوى منتج واحد وحقائق أنواعه
// بييجوا لوحدهم في getProduct، فصفحة المنتج ما تبنيش الـ170 منتج مرتين
// (layout بـload() وصفحة بـload(60, slug) كانوا مفتاحي cache مختلفين).
const load = cache(async (ttl = 60) => {
  const [rows, cats, prices, imgs, vimgs, bestRanked] = await Promise.all([
    restPaged<Row>("storefront_catalog?select=*&order=created_at.desc,variant_id.asc", ttl),
    rest<CatRow[]>("storefront_categories?select=*&order=name.asc", ttl),
    // سعر الموقع بعد العروض. لو العرض متشال، الصف بيرجع نفس سعر القايمة.
    restPaged<PriceRow>("storefront_prices?select=product_id,base_price,site_price,on_offer&order=product_id.asc", ttl).catch(loggedEmpty("storefront_prices")),
    // صور المنتجات الزيادة. لو ملف الـ SQL لسه ما اتشغّلش، الصفحة بتكمل بالصورة الواحدة.
    restPaged<ImgRow>("storefront_product_images?select=product_id,image_url,position,is_main&order=product_id.asc,position.asc,image_url.asc", ttl).catch(loggedEmpty("storefront_product_images")),
    // صور كل نوع على حدة. لو الجدول لسه فاضي أو الـ view مش موجود، بنكمل بصور المنتج.
    restPaged<VImgRow>("storefront_variant_images?select=variant_id,image_url,position,is_main&order=variant_id.asc,position.asc,image_url.asc", ttl).catch(loggedEmpty("storefront_variant_images")),
    // الأكثر مبيعًا آخر ٣٠ يوم — ترتيب بس من غير أرقام (sql/34). لو الـview لسه
    // ما اتعملش على البراند، القراءة بترجع فاضي وبنحسب الترتيب تحت من الأرقام.
    restPaged<BestRankRow>("storefront_bestsellers_rank?select=product_id,rank&order=product_id.asc", ttl).catch(loggedEmpty("storefront_bestsellers_rank")),
  ]);
  // ترتيب الأكثر مبيعًا لكل منتج (1 = الأكثر مبيعًا). المنتج اللي مش في الليستة = من غير مبيعات.
  const rankOf = new Map<string, number>();
  if (bestRanked.length) {
    for (const b of bestRanked) {
      const id = String(b.product_id);
      const rk = numOr(b.rank);
      if (!rk) continue;
      const cur = rankOf.get(id);
      if (cur == null || rk < cur) rankOf.set(id, rk);
    }
  } else {
    // خطة احتياطية لحد ما sql/34 يتشغّل: بنقرا الكميات ونحوّلها لترتيب هنا على
    // السيرفر. الترتيب بنفس منطق القسم: مجموع كمية المنتج (بأنواعه) تنازليًا،
    // والتعادل بترتيب الكتالوج (الأحدث الأول) — عشان الشكل ما يتغيّرش.
    const nums = await restPaged<BestRow>("storefront_bestsellers?select=product_id,sold_30d&order=product_id.asc", ttl).catch(loggedEmpty("storefront_bestsellers"));
    const groupOf = new Map<string, string>();
    const groupIndex = new Map<string, number>();
    rows.forEach((r, i) => {
      const gid = r.group_id ?? r.variant_id;
      groupOf.set(r.variant_id, gid);
      if (!groupIndex.has(gid)) groupIndex.set(gid, i);
    });
    const groupQty = new Map<string, number>();
    for (const n of nums) {
      const vid = String(n.product_id);
      const gid = groupOf.get(vid) ?? vid;
      groupQty.set(gid, (groupQty.get(gid) ?? 0) + numOr(n.sold_30d));
    }
    const groupRank = new Map<string, number>();
    [...groupQty.entries()]
      .sort((a, b) => b[1] - a[1] || (groupIndex.get(a[0]) ?? 1e9) - (groupIndex.get(b[0]) ?? 1e9))
      .forEach(([gid], i) => groupRank.set(gid, i + 1));
    for (const [vid, gid] of groupOf) {
      const rk = groupRank.get(gid);
      if (rk) rankOf.set(vid, rk);
    }
  }
  // بنحوّل الترتيب لرقم تنازلي عشان الترتيب الحالي (b.sold30 - a.sold30) يفضل زي ما هو.
  const rankScore = (variants: Row[]) => {
    let bestRk = Number.POSITIVE_INFINITY;
    for (const r of variants) {
      const rk = rankOf.get(r.variant_id);
      if (rk != null && rk < bestRk) bestRk = rk;
    }
    return Number.isFinite(bestRk) ? 1_000_000 - bestRk : 0;
  };
  const priceOf = new Map(prices.map((x) => [x.product_id, x]));
  // الأساسية الأول، وبعدها ترتيب المالك. الصور المكرّرة بتتشال.
  const imagesOf = new Map<string, string[]>();
  for (const r of [...imgs].sort((a, b) => (Number(b.is_main) - Number(a.is_main)) || (Number(a.position) - Number(b.position)))) {
    const list = imagesOf.get(r.product_id) ?? [];
    if (r.image_url && !list.includes(r.image_url)) list.push(r.image_url);
    imagesOf.set(r.product_id, list);
  }
  // نفس الترتيب لصور الأنواع: الأساسية الأول، وبعدها ترتيب المالك، من غير تكرار.
  const variantPhotosOf = new Map<string, string[]>();
  for (const r of [...vimgs].sort((a, b) => (Number(b.is_main) - Number(a.is_main)) || (Number(a.position) - Number(b.position)))) {
    const list = variantPhotosOf.get(r.variant_id) ?? [];
    if (r.image_url && !list.includes(r.image_url)) list.push(r.image_url);
    variantPhotosOf.set(r.variant_id, list);
  }
  const categories: Category[] = cats.map((c, i) => ({ id: c.id, slug: c.id, name: { ar: categoryNameAr(c.name), en: c.name }, tint: tints[i % tints.length] }));
  const groups = new Map<string, Row[]>();
  for (const r of rows) { const k = r.group_id ?? r.variant_id; groups.set(k, [...(groups.get(k) ?? []), r]); }
  const products: Product[] = [];
  groups.forEach((rs, key) => {
    const first = rs[0];
    const variants: Variant[] = rs.map((r) => ({
      id: r.variant_id, flavor: r.flavor ? { ar: r.flavor, en: r.flavor } : null,
      // مقاس العرض على الموقع بس (بنود تنظيف معتمدة) — قيمة الـPOS ما بتتعدلش.
      size: displaySize(key, textOr(r.size)), price: numOr(priceOf.get(r.variant_id)?.site_price ?? r.price), stock: Math.min(20, numOr(r.stock)) /* سقف العرض: المخزون الدقيق ما يتبعتش في payload كل صفحة (continue20) */,
      // عرض النوع نفسه: الشريحة بتبني الكارت من النوع اللي عليه العرض، مش من الأرخص.
      ...(priceOf.get(r.variant_id)?.on_offer
        ? { onOffer: true, compareAt: numOr(priceOf.get(r.variant_id)?.base_price ?? r.price) }
        : {}),
    }));
    // القسم ممكن يكون فاضي في أول نوع وموجود في نوع تاني من نفس المنتج، فبناخد أول قسم
    // حقيقي في المجموعة. لو المنتج مالوش قسم خالص بيفضل فاضي وبيتعرض من غير قسم.
    const categoryId = rs.find((r) => r.category_id)?.category_id ?? "";
    // نفس المنطق للماركة: أول ماركة مكتوبة في أي نوع من المجموعة، مش أول
    // نوع وخلاص. لو كل الأنواع بلا ماركة بتفضل فاضية — مفيش ماركة مخترعة.
    const productBrand = rs.map((r) => clean(r.brand)).find(Boolean) ?? "";
    // السعر القديم المشطوب بيتاخد من النوع اللي سعره هو المعروض (أرخص نوع بعد الخصم)،
    // عشان الشارة والخصم يطابقوا السعر اللي العميل بيدفعه فعلًا. نوع أرخص من غير
    // عرض معناها مفيش خصم على الكارت، حتى لو نوع تاني عليه عرض.
    const cheapestRow = rs.reduce((a, r) => {
      const pa = numOr(priceOf.get(a.variant_id)?.site_price ?? a.price);
      const pr = numOr(priceOf.get(r.variant_id)?.site_price ?? r.price);
      return pr < pa ? r : a;
    });
    const cheapestPrice = priceOf.get(cheapestRow.variant_id);
    const onOffer = !!cheapestPrice?.on_offer;
    // صور المنتج: الأساسية من الجاليري، ولو مفيش جاليري بترجع لصورة المنتج القديمة،
    // وبعدها لأول صورة في أول نوع ليه صور.
    const extra = imagesOf.get(key) ?? [];
    const variantFirst = rs.map((r) => r.image_url).find((u) => !!u) ?? "";
    const mainImage = extra[0] || variantFirst || first.image_url || "";
    // صور الأنواع: الأول صور النوع اللي المالك ضافها بنفسه (sql/22)، وبعدها
    // صورة النوع الواحدة اللي في الـ POS (products.image_url). النوع اللي ملهوش
    // أي صورة مش بيدخل هنا خالص، فبيرجع لصور المنتج/المجموعة زي الأول.
    // لو المالك رفع صور للنوع، لازم تظهر حتى لو ده النوع المنشور الوحيد.
    // النوع الوحيد اللي ملوش صور خاصة يفضل على الشكل القديم.
    const multiVariant = rs.length > 1;
    const variantImages: Record<string, string[]> = {};
    // صور المالك للنوع لوحدها (من غير صورة الـPOS). الجاليري بيستخدمها عشان يفرّق
    // بين "صور المالك للنوع" و"صورة النوع الواحدة": صور المالك بتبقى الشريط،
    // والنوع اللي ملهوش صور بيفضل على جاليري المنتج/المجموعة زي الأول.
    const variantOwn: Record<string, string[]> = {};
    for (const r of rs) {
      const own = variantPhotosOf.get(r.variant_id) ?? [];
      const list = own.length ? own : r.image_url ? [r.image_url] : [];
      if (own.length) variantOwn[r.variant_id] = own;
      if ((multiVariant || own.length > 0) && list.length) variantImages[r.variant_id] = list;
    }
    const compareAt = onOffer ? numOr(cheapestPrice?.base_price ?? cheapestRow.price) : undefined;
    // اسم وماركة العرض على الموقع بس (بنود تنظيف معتمدة من محمد) —
    // اسم وماركة الـPOS زي ما هما، ومفيش كتابة راجعة لأي جدول.
    const override = productOverride(key);
    const displayName = override?.name ?? textOr(first.product_name);
    products.push({
      id: key, slug: key, name: { ar: displayName, en: displayName },
      categoryId, brand: override?.brand ?? displayBrand(productBrand),
      price: Math.min(...variants.map((v) => v.price)),
      ...(compareAt ? { compareAt } : {}),
      rating: 0, reviews: 0, goals: [],
      // المحتوى اللي المالك كتبه من الـPOS. منتج من غير محتوى بيفضل زي دلوقتي:
      // وصف فاضي، مفيش فوائد، ومعلومات المنتج فيها الماركة بس.
      // المحتوى الطويل بيتملى في getProduct لمنتج الصفحة بس.
      description: l10n(null, null),
      benefits: [],
      facts: { servings: "", serving: "" },
      variants, createdAt: textOr(first.created_at), sold: 0,
      // درجة ترتيب الأكثر مبيعًا (أعلى = أشهر). منتج بلا مبيعات = صفر.
      sold30: rankScore(rs),
      // image_url is carried separately; see ProductImage change note in README
      ...(mainImage ? { image: mainImage } : {}),
      ...(extra.length ? { images: extra } : {}),
      ...(Object.keys(variantImages).length ? { variantImages } : {}),
      ...(Object.keys(variantOwn).length ? { variantOwn } : {}),
    } as Product);
  });
  return { categories, products };
});

export const supabaseAdapter: StoreAdapter = {
  async getCategories() { return (await load()).categories; },
  async listProducts(q: ListQuery) { const { categories, products } = await load(); return listFrom(products, categories, q); },
  // صفحة المنتج: كاش 60 ثانية زي باقي الصفحات (تخفيف استهلاك 2026-12-29)؛
  // تغييرات الـPOS تظهر خلال دقيقة بدل ثواني.
  async getProduct(slug) {
    const s = slug.toLowerCase();
    const base = (await load()).products.find((p) => p.slug === s);
    if (!base) return null;
    // محتوى المنتج ده بس + حقائق أنواعه، من غير إعادة بناء الكتالوج.
    // لو ملفات الـSQL لسه ما اتشغّلتش، الصفحة بتكمل من غير محتوى زي الأول.
    const ids = base.variants.map((v) => v.id);
    const [content, variantFacts] = await Promise.all([
      rest<ContentRow[]>(`storefront_product_content?select=*&product_id=eq.${encodeURIComponent(s)}&limit=1`, 60).catch(loggedEmpty("storefront_product_content")),
      ids.length ? rest<{ variant_id: string; servings: string; serving_size: string }[]>(
        `storefront_product_variant_facts?select=variant_id,servings,serving_size&variant_id=in.(${ids.map(encodeURIComponent).join(",")})`, 60
      ).catch(loggedEmpty("storefront_product_variant_facts")) : [],
    ]);
    const c = content[0];
    const factsOf = new Map(variantFacts.map((f) => [f.variant_id, { servings: clean(f.servings), serving: clean(f.serving_size) }]));
    return {
      ...base,
      description: l10n(c?.description_ar, c?.description_en),
      benefits: lines(c?.benefits_ar, c?.benefits_en),
      ...(clean(c?.ingredients_ar) || clean(c?.ingredients_en) ? { ingredients: l10n(c?.ingredients_ar, c?.ingredients_en) } : {}),
      ...(clean(c?.usage_ar) || clean(c?.usage_en) ? { usage: l10n(c?.usage_ar, c?.usage_en) } : {}),
      ...(clean(c?.warnings_ar) || clean(c?.warnings_en) ? { warnings: l10n(c?.warnings_ar, c?.warnings_en) } : {}),
      ...(lines(c?.goals_ar, c?.goals_en).length ? { goalsText: lines(c?.goals_ar, c?.goals_en) } : {}),
      variants: base.variants.map((v) => ({ ...v, facts: factsOf.get(v.id) })),
    } as Product;
  },
  async getRelated(p, limit = 4) {
    const { products } = await load();
    return relatedFrom(products, p, limit);
  },
  async suggest(q) { const { categories, products } = await load(); return suggestFrom(products, categories, q); },
};
