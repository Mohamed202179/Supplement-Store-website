import { notFound } from "next/navigation";
import Link from "next/link";
import { Star, Truck, ShieldCheck, RotateCcw, TriangleAlert } from "lucide-react";
import ProductFacts from "@/components/ProductFacts";
import AddToCart from "@/components/AddToCart";
import ProductImage from "@/components/ProductImage";
import ProductGallery from "@/components/ProductGallery";
import VariantPick from "@/components/VariantPick";
import { TextProvider } from "@/components/TextProvider";
import ProductCard from "@/components/ProductCard";
import { store } from "@/lib/data";
import { isLang, makeTr, goals as G } from "@/lib/i18n";
import { getSiteContent } from "@/lib/site";
import { t, num, arDigitsText, arContentUnits } from "@/lib/format";
import type { Metadata } from "next";
import { breadcrumbLd, clip, shareMeta, SITE_URL } from "@/lib/seo";
import { shareImage } from "@/lib/images";
import type { Lang } from "@/lib/types";
import { nameStartsWithBrand, pickVariant } from "@/lib/variantPick";

export async function generateStaticParams() { const { items } = await store.listProducts({}); return ["ar", "en"].flatMap((lang) => items.map((p) => ({ lang, slug: p.slug }))); }
export const dynamicParams = true;
// صفحة المنتج بتتجدّد كل 60 ثانية (تخفيف استهلاك 2026-12-29 بأمر محمد:
// الـ5 ثواني كانت بتولّد الصفحة مع كل زيارة تقريبًا وعدّت حدود الاستضافة).
// تغيير صورة/سعر من الـPOS يظهر خلال دقيقة.
export const revalidate = 60;

export async function generateMetadata({ params }: { params: { lang: string; slug: string } }): Promise<Metadata> {
  const lang: Lang = isLang(params.lang) ? params.lang : "ar";
  const [p, site] = await Promise.all([store.getProduct(params.slug), getSiteContent()]);
  if (!p) return { title: `${lang === "ar" ? "المنتج مش موجود" : "Product not found"} | ${t(site.storeName, lang)}`, robots: { index: false, follow: false } };
  const name = t(p.name, lang);
  // محتوى ناقص: وصف مركّب من بيانات ظاهرة أصلًا (ماركة/حجم/حصص) بدل
  // صيغة فاضية، من غير أي ادعاء جديد (continue20).
  const factBits = [p.brand, p.facts?.servings ? (lang === "ar" ? `${p.facts.servings} حصة` : `${p.facts.servings} servings`) : "", p.variants[0]?.size].filter(Boolean).join(lang === "ar" ? "، " : ", ");
  const fallback = lang === "ar" ? `${name}${factBits ? ` — ${factBits}` : ""} من ${t(site.storeName, lang)}، ${t(site.tagline, lang)}` : `${name}${factBits ? ` — ${factBits}` : ""} at ${t(site.storeName, lang)}, ${t(site.tagline, lang)}`;
  const desc = clip(arDigitsText(arContentUnits(t(p.description, lang), lang), lang) || fallback);
  return shareMeta(lang, `${name} | ${t(site.storeName, lang)}`, desc, `products/${p.slug}`, p.image || p.images?.[0], "product", t(site.storeName, lang));
}

export default async function ProductPage({ params }: { params: { lang: string; slug: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  // إعدادات الموقع بتتقرا بالتوازي مع المنتج بدل انتظارها بعده — كل
  // رحلة شبكة بتتشال من طريق فتح الصفحة بتفرق على موبايل العميل.
  const sitePromise = getSiteContent();
  const p0 = await store.getProduct(params.slug);
  if (!p0) notFound();
  const [cats, rel, site] = await Promise.all([store.getCategories(), store.getRelated(p0, 4), sitePromise]);
  // سعر المنتج (والسعر المشطوب) جاي من كتالوج الموقع اللي بيتحسب من جدول العروض
  // (storefront_prices)، فصفحة المنتج والسلة والطلب والبانر بيقروا نفس الرقم.
  const p = p0;
  const tr = makeTr(site.texts);
  // المنتج ممكن يكون من غير قسم في قاعدة البراند (زي منتجات B-fit اللي لسه ما اتصنّفتش).
  // بنعرض صفحته عادي، وبنشيل بس جزء القسم من المسار. مفيش قسم مخترع هنا.
  const cat = cats.find((c) => c.id === p.categoryId) ?? null;
  // أكتر من صورة = جاليري. صورة واحدة (أو مفيش) = نفس الشكل القديم بالحرف.
  const gallery = p.images && p.images.length > 1 ? p.images : null;
  // صور الأنواع: لو أي نوع ليه صور، بنعرض الجاليري حتى لو المنتج نفسه مالوش جاليري.
  const variantImages = p.variantImages ?? {};
  const hasVariantImages = Object.values(variantImages).some((a) => a.length > 0);
  // اللي بيتعرض لما النوع المختار ملوش صور: جاليري المنتج، وإلا صورته الواحدة.
  const fallback = gallery ?? (p.image ? [p.image] : []);
  // الأهداف: مفاتيح القاموس الأول، وبعدها أهداف المحتوى المكتوبة من الـPOS.
  const goalChips = [
    ...p.goals.map((g) => ({ key: g, text: G[g]?.[lang] ?? g })),
    ...(p.goalsText ?? []).map((g, i) => ({ key: `content-${i}`, text: g[lang] })),
  ].filter((g) => g.text);
  const benefits = p.benefits.map(b => arDigitsText(arContentUnits(b[lang], lang), lang)).filter(Boolean);
  const inStock = p.variants.some((v) => v.stock > 0);
  // سعر JSON-LD لازم يطابق اللي العميل شايفه عند فتح الصفحة: أرخص نوع
  // متاح (pickVariant، نفس الكارت وصفحة المنتج). p.price هو أرخص نوع
  // عمومًا حتى لو نافد — Iso 100 كان بيعلن 2,400 لجوجل والمعروض 5,500.
  // أكتر من سعر متاح = AggregateOffer أدناه هو سعر الفتح نفسه.
  const shown = pickVariant(p);
  const lowPrice = shown?.price ?? p.price;
  const offerPrices = p.variants.filter((v) => v.stock > 0).map((v) => v.price);
  const highPrice = offerPrices.length ? Math.max(...offerPrices) : lowPrice;
  const productUrl = `${SITE_URL}/${lang}/products/${p.slug}/`;
  // سطر الماركة فوق العنوان: الماركة لو مكتوبة والاسم مش بيبدأ بها (وإلا
  // بتتكرر حرفيًا فوق العنوان)، وإلا اسم القسم — من غير اختراع ماركة.
  const eyebrow = (p.brand && !nameStartsWithBrand(t(p.name, lang), p.brand) ? p.brand : "") || (cat ? t(cat.name, lang) : "");
  // نسخة المتصفح من المنتج لمكوّنات الشراء والجاليري بس: النصوص الطويلة
  // (وصف/فوائد/مكونات/استخدام/تحذيرات/أهداف) اترندرت من السيرفر فوق
  // خلاص، وبعتها تاني في payload الصفحة بيبطّأ فتحها على الموبايل.
  // الأنواع والأسعار والمخزون والصور والحقائق زي ما هي بالحرف.
  // حذف المفاتيح فعليًا بدل undefined: undefined بتتسلسل $undefined في RSC.
  const { ingredients: _i, usage: _u, warnings: _w, goalsText: _g, images: _im, variantOwn: _vo, ...pRest } = p as typeof p & { variantOwn?: unknown };
  void _i; void _u; void _w; void _g; void _im; void _vo;
  const pClient = { ...pRest, description: { ar: "", en: "" }, benefits: [], goals: [] };
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: t(p.name, lang),
    ...(p.brand ? { brand: { "@type": "Brand", name: p.brand } } : {}),
    ...(t(p.description, lang) ? { description: clip(arDigitsText(arContentUnits(t(p.description, lang), lang), lang), 500) } : {}),
    ...(() => { const imgs = [...new Set((p.images?.length ? p.images : [p.image]).filter(Boolean).map((u) => shareImage(u as string)).filter(Boolean))]; return imgs.length ? { image: imgs } : {}; })(),
    ...(Number.isFinite(lowPrice) && lowPrice > 0 ? { offers: inStock && highPrice > lowPrice
      ? {
          "@type": "AggregateOffer",
          priceCurrency: "EGP",
          lowPrice,
          highPrice,
          offerCount: offerPrices.length,
          availability: "https://schema.org/InStock",
          url: productUrl,
        }
      : {
          "@type": "Offer",
          priceCurrency: "EGP",
          price: lowPrice,
          availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          url: productUrl,
        } } : {}),
    // No aggregateRating until real recorded reviews exist for the product.
    ...(p.reviews > 0 && p.rating > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating, reviewCount: p.reviews } } : {}),
  };
  return (
    <div className="container-x py-6">
      <meta property="og:type" content="product" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd([
        { name: tr("home", lang), path: lang },
        ...(cat ? [{ name: t(cat.name, lang), path: `${lang}/collections/${cat.slug}` }] : []),
        { name: t(p.name, lang), path: `${lang}/products/${p.slug}` },
      ])).replace(/</g, "\\u003c") }} />
      <p className="dd-crumb mb-4 text-xs text-neutral-500"><Link prefetch={false} href={`/${lang}`}>{tr("home", lang)}</Link>{cat && <> / <Link prefetch={false} href={`/${lang}/collections/${cat.slug}`}>{t(cat.name, lang)}</Link></>} / {t(p.name, lang)}</p>
      <VariantPick p={pClient}>
      <div className="grid gap-8 md:grid-cols-2">
        {gallery || hasVariantImages ? <ProductGallery p={pClient} images={fallback} variantImages={variantImages} lang={lang} /> : (
          <div className="grid gap-3">
            <ProductImage p={pClient} size="hero" priority className="aspect-square w-full rounded-2xl" />
          </div>
        )}
        <div className="space-y-5">
          <div>
            {eyebrow && <p className="text-sm font-bold text-brand-600">{eyebrow}</p>}
            <h1 className="dd-ptitle mt-1 text-3xl font-black">{t(p.name, lang)}</h1>
            {p.reviews > 0 && p.rating > 0 && <div className="mt-2 flex items-center gap-2 text-sm text-neutral-600"><Star size={16} className="fill-amber-400 text-amber-400" /><b>{num(p.rating, lang)}</b> ({num(p.reviews, lang)} {tr("reviews", lang)})</div>}
          </div>
          {t(p.description, lang) && <p className="whitespace-pre-line leading-7 text-neutral-700">{arDigitsText(arContentUnits(t(p.description, lang), lang), lang)}</p>}
          {/* الإكسسوارات أنواعها نسخ مش نكهات (شداد/ميدالية): العنوان
              «النوع / Type» بدل «النكهة / Flavor» — طبقة عرض بس،
              بيانات المنتج وPOS زي ما هي. */}
          {p.categoryId === "accessories" || cat?.slug === "accessories" ? (
            <TextProvider texts={{ ...site.texts, flavor: { ar: "النوع", en: "Type" } }}>
              <AddToCart p={pClient} lang={lang} />
            </TextProvider>
          ) : (
            <AddToCart p={pClient} lang={lang} />
          )}
          <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
            <div className="rounded-lg bg-neutral-50 p-3"><ShieldCheck className="mx-auto mb-1 text-brand-600" />{tr("trust1", lang)}</div>
            <div className="rounded-lg bg-neutral-50 p-3"><Truck className="mx-auto mb-1 text-brand-600" />{tr("trust2", lang)}</div>
            <div className="rounded-lg bg-neutral-50 p-3"><RotateCcw className="mx-auto mb-1 text-brand-600" />{tr("trust3", lang)}</div>
          </div>
          <div className="flex flex-wrap gap-2">{goalChips.map((g) => <span key={g.key} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">{g.text}</span>)}</div>
        </div>
      </div>
      <div className="mt-10 grid gap-8 md:grid-cols-2">
        {benefits.length > 0 && (
          <section className="rv"><h2 className="h-section mb-4 !text-xl">{tr("benefits", lang)}</h2>
            <ul className="space-y-2">{benefits.map((b, i) => <li key={i} className="flex items-start gap-2"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-600" />{b}</li>)}</ul></section>
        )}
        <ProductFacts p={pClient} lang={lang} category={cat ? t(cat.name, lang) : ""} labels={{ title: tr("facts", lang), size: tr("size", lang), servings: tr("factServings", lang),
          serving: tr("factServing", lang), protein: tr("factProtein", lang), brand: tr("factBrand", lang),
          category: tr("factCategory", lang) }} />
      </div>
      </VariantPick>
      {/* المكونات وطريقة الاستخدام: بيظهروا بس لو المالك كتبهم من الـPOS. */}
      {(p.ingredients || p.usage) && (
        <div className="mt-10 grid gap-8 md:grid-cols-2">
          {p.ingredients && (
            <section className="rv"><h2 className="h-section mb-3 !text-xl">{tr("ingredients", lang)}</h2>
              <p className="whitespace-pre-line leading-7 text-neutral-700">{arDigitsText(arContentUnits(t(p.ingredients, lang), lang), lang)}</p></section>
          )}
          {p.usage && (
            <section className="rv"><h2 className="h-section mb-3 !text-xl">{tr("usage", lang)}</h2>
              <p className="whitespace-pre-line leading-7 text-neutral-700">{arDigitsText(arContentUnits(t(p.usage, lang), lang), lang)}</p></section>
          )}
        </div>
      )}
      {/* التحذيرات: قسم مستقل باين لوحده (قرار محمد 2026-12-26)، بيظهر بس
          لو التحذير مكتوب في محتوى الموقع — منتج من غير تحذير مفيش قسم فاضي. */}
      {p.warnings && t(p.warnings, lang) && (
        <section className="rv mt-10 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="mb-2 flex items-center gap-2 text-xl font-black text-amber-800">
            <TriangleAlert size={22} className="shrink-0 text-amber-600" aria-hidden />
            {tr("warnings", lang)}
          </h2>
          <p className="whitespace-pre-line leading-7 text-neutral-800">{arDigitsText(arContentUnits(t(p.warnings, lang), lang), lang)}</p>
        </section>
      )}
      {rel.length > 0 && (
        <section className="mt-12">
          <h2 className="h-section mb-5">{tr("related", lang)}</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{rel.map((r) => <ProductCard key={r.id} p={r} lang={lang} texts={site.texts} />)}</div>
        </section>
      )}
    </div>
  );
}
