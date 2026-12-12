// Read-only catalog from the brand's POS schema through the two anon-safe views (see sql/01_storefront_read_views.sql).
// No supabase-js: plain PostgREST over fetch, server side only. Anon key is public by design; it can only read the views.
import type { StoreAdapter } from "./adapter";
import type { Category, ListQuery, Product, Variant } from "../types";
import { brand } from "../brand";
import { listFrom, suggestFrom } from "./query";

type Row = { variant_id: string; group_id: string | null; product_name: string; flavor: string | null; size: string | null; brand: string | null; category_id: string | null; price: number | string; stock: number | string; image_url: string | null; created_at: string };
type CatRow = { id: string; name: string; image_url: string | null };
type PriceRow = { product_id: string; base_price: number | string; site_price: number | string; on_offer: boolean };
// صور المنتجات الزيادة (sql/17_web_product_images.sql). الأساسية الأول وبعدها الترتيب.
type ImgRow = { product_id: string; image_url: string; position: number | string; is_main: boolean };
// صور كل نوع على حدة (sql/22_web_variant_images.sql). مفتاحها variant_id.
type VImgRow = { variant_id: string; image_url: string; position: number | string; is_main: boolean };

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// مدة كاش القراءة بالثواني. القوايم 60 ثانية، وصفحة المنتج 5 ثواني عشان أي
// صورة أو سعر بيتغيّر من الـPOS يظهر على المتجر في ثواني من غير hard refresh —
// ومن غير ما نقرأ من القاعدة في كل زيارة (الصفحة نفسها بتتقدم من كاش ISR).
async function rest<T>(path: string, ttl = 60): Promise<T> {
  if (!URL_ || !KEY) throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY missing");
  const r = await fetch(`${URL_}/rest/v1/${path}`, {
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": brand.data.schema },
    next: { revalidate: ttl },
  });
  if (!r.ok) throw new Error(`catalog read failed ${r.status}`);
  return r.json();
}

const tints = ["#e11d48", "#2563eb", "#ea580c", "#7c3aed", "#0d9488", "#ca8a04", "#dc2626", "#475569"];

// قيم الكتالوج بترجع من قاعدة البراند وممكن تكون null أو مش رقم (منتج من غير سعر أو مخزون).
// بنظّفها هنا مرة واحدة، فالصفحات بتشتغل على قيم مضمونة.
const numOr = (v: number | string | null | undefined) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const textOr = (v: string | null | undefined) => v ?? "";

async function load(ttl = 60) {
  const [rows, cats, prices, imgs, vimgs] = await Promise.all([
    rest<Row[]>("storefront_catalog?select=*&order=created_at.desc&limit=2000", ttl),
    rest<CatRow[]>("storefront_categories?select=*&order=name.asc", ttl),
    // سعر الموقع بعد العروض. لو العرض متشال، الصف بيرجع نفس سعر القايمة.
    rest<PriceRow[]>("storefront_prices?select=product_id,base_price,site_price,on_offer", ttl).catch(() => [] as PriceRow[]),
    // صور المنتجات الزيادة. لو ملف الـ SQL لسه ما اتشغّلش، الصفحة بتكمل بالصورة الواحدة.
    rest<ImgRow[]>("storefront_product_images?select=product_id,image_url,position,is_main&limit=2000", ttl).catch(() => [] as ImgRow[]),
    // صور كل نوع على حدة. لو الجدول لسه فاضي أو الـ view مش موجود، بنكمل بصور المنتج.
    rest<VImgRow[]>("storefront_variant_images?select=variant_id,image_url,position,is_main&limit=5000", ttl).catch(() => [] as VImgRow[]),
  ]);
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
  const categories: Category[] = cats.map((c, i) => ({ id: c.id, slug: c.id, name: { ar: c.name, en: c.name }, tint: tints[i % tints.length] }));
  const groups = new Map<string, Row[]>();
  for (const r of rows) { const k = r.group_id ?? r.variant_id; groups.set(k, [...(groups.get(k) ?? []), r]); }
  const products: Product[] = [];
  groups.forEach((rs, key) => {
    const first = rs[0];
    const variants: Variant[] = rs.map((r) => ({
      id: r.variant_id, flavor: r.flavor ? { ar: r.flavor, en: r.flavor } : null,
      size: textOr(r.size), price: numOr(priceOf.get(r.variant_id)?.site_price ?? r.price), stock: numOr(r.stock),
    }));
    // القسم ممكن يكون فاضي في أول نوع وموجود في نوع تاني من نفس المنتج، فبناخد أول قسم
    // حقيقي في المجموعة. لو المنتج مالوش قسم خالص بيفضل فاضي وبيتعرض من غير قسم.
    const categoryId = rs.find((r) => r.category_id)?.category_id ?? "";
    // لو أي نوع عليه عرض، بنعرض السعر القديم مشطوب جنب سعر الموقع
    const onOffer = rs.some((r) => priceOf.get(r.variant_id)?.on_offer);
    // صور المنتج: الأساسية من الجاليري، ولو مفيش جاليري بترجع لصورة المنتج القديمة،
    // وبعدها لأول صورة في أول نوع ليه صور.
    const extra = imagesOf.get(key) ?? [];
    const variantFirst = rs.map((r) => r.image_url).find((u) => !!u) ?? "";
    const mainImage = extra[0] || variantFirst || first.image_url || "";
    // صور الأنواع: الأول صور النوع اللي المالك ضافها بنفسه (sql/22)، وبعدها
    // صورة النوع الواحدة اللي في الـ POS (products.image_url). النوع اللي ملهوش
    // أي صورة مش بيدخل هنا خالص، فبيرجع لصور المنتج/المجموعة زي الأول.
    // المنتج اللي ليه نوع واحد مش داخل هنا عشان يفضل على شكله القديم بالحرف.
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
      if (multiVariant && list.length) variantImages[r.variant_id] = list;
    }
    const compareAt = onOffer ? Math.min(...rs.map((r) => numOr(priceOf.get(r.variant_id)?.base_price ?? r.price))) : undefined;
    products.push({
      id: key, slug: key, name: { ar: textOr(first.product_name), en: textOr(first.product_name) },
      categoryId, brand: textOr(first.brand),
      price: Math.min(...variants.map((v) => v.price)),
      ...(compareAt ? { compareAt } : {}),
      rating: 0, reviews: 0, goals: [],
      description: { ar: "", en: "" }, benefits: [], facts: { servings: "", serving: "" },
      variants, createdAt: textOr(first.created_at), sold: 0,
      // image_url is carried separately; see ProductImage change note in README
      ...(mainImage ? { image: mainImage } : {}),
      ...(extra.length ? { images: extra } : {}),
      ...(Object.keys(variantImages).length ? { variantImages } : {}),
      ...(Object.keys(variantOwn).length ? { variantOwn } : {}),
    } as Product);
  });
  return { categories, products };
}

export const supabaseAdapter: StoreAdapter = {
  async getCategories() { return (await load()).categories; },
  async listProducts(q: ListQuery) { const { categories, products } = await load(); return listFrom(products, categories, q); },
  // صفحة المنتج: كاش 5 ثواني بس (بدل 60) عشان صور/أسعار الـPOS تظهر بسرعة.
  async getProduct(slug) { return (await load(5)).products.find((p) => p.slug === slug) ?? null; },
  async getRelated(p, limit = 4) {
    const { products } = await load();
    return products.filter((x) => x.id !== p.id && x.categoryId === p.categoryId).concat(products.filter((x) => x.categoryId !== p.categoryId)).slice(0, limit);
  },
  async suggest(q) { const { categories, products } = await load(); return suggestFrom(products, categories, q); },
};
