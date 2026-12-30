import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import Listing from "@/components/Listing";
import ListingSkeleton from "@/components/ListingSkeleton";
import ActiveChipScroll from "@/components/ActiveChipScroll";
import { store } from "@/lib/data";
import { goals, isLang, makeTr } from "@/lib/i18n";
import { getSiteContent } from "@/lib/site";
import { productCount, t } from "@/lib/format";
import { variantCards } from "@/lib/variantCards";
import type { Metadata } from "next";
import { breadcrumbLd, shareMeta, SITE_URL } from "@/lib/seo";
import type { Lang } from "@/lib/types";

// ديناميكية عشان أول ٨ كروت يترندروا على السيرفر (فحص continue18):
// النسخة الثابتة كانت بتطلع «جاري تحميل المنتجات…» وصفر كارت في HTML
// رغم إن بيانات الكتالوج موجودة في الصفحة أصلًا. بيانات الكتالوج نفسها
// لسه مكاشة من مصدرها، فده رندر بس مش قراءة قاعدة جديدة كل زيارة.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params, searchParams }: { params: { lang: string; slug: string }; searchParams?: Record<string, string | string[] | undefined> }): Promise<Metadata> {
  const lang: Lang = isLang(params.lang) ? params.lang : "ar";
  const [cats, site, { items }] = await Promise.all([store.getCategories(), getSiteContent(), store.listProducts({})]);
  const tr = makeTr(site.texts);
  const slug = params.slug.toLowerCase();
  const cat = cats.find((c) => c.slug === slug);
  if (slug !== "all" && !cat) {
    return { title: `${lang === "ar" ? "القسم مش موجود" : "Collection not found"} | ${t(site.storeName, lang)}`, robots: { index: false, follow: false } };
  }
  // صفحة ماركة/هدف واحدة مربوطة من الرئيسية (شريط اللوجوهات/كروت
  // الأهداف) تستاهل عنوان وcanonical ذاتي بدل نسخة مكررة من «كل
  // المنتجات» جوجل بيتجاهلها؛ أي تركيبة فلاتر تانية canonical للأساس.
  const one = (k: string) => { const v = searchParams?.[k]; return typeof v === "string" && v ? v : ""; };
  const brandQ = one("brand"); const goalQ = one("goal");
  const filterKeys = Object.keys(searchParams ?? {}).filter((k) => searchParams?.[k]);
  const single = filterKeys.length === 1 && (brandQ || goalQ);
  const inCat = cat ? items.filter((p) => p.categoryId === cat.id) : items;
  const scoped = brandQ ? inCat.filter((p) => p.brand === brandQ) : goalQ ? inCat.filter((p) => p.goals.includes(goalQ)) : inCat;
  const baseTitle = cat ? t(cat.name, lang) : tr("all", lang);
  // عنوان الماركة يفضل ثابت مع الفرز/أي فلتر إضافي (فحص 2026-12-30):
  // كان بيرجع «كل المنتجات» أول ما يضاف sort، رغم إن المعروض ماركة واحدة.
  const title = brandQ ? brandQ : goalQ ? (goals[goalQ]?.[lang] ?? baseTitle) : baseTitle;
  const topBrands = Array.from(new Set(scoped.map((p) => p.brand).filter(Boolean))).slice(0, 3).join(lang === "ar" ? "، " : ", ");
  // العدد على نفس أساس الكروت المعروضة: «كل المنتجات» بتعرض كارت لكل
  // نوع (١٧٠ كارت) فوصف SEO ما يقولش عدد المجموعات (١٠٦) — رقم جوجل
  // والمشاركة يطابق اللي العميل شايفه في الصفحة وعدّادها. صفحات
  // الأقسام مجمعة فعددها زي ما هو.
  const shownCount = slug === "all" ? variantCards(scoped).length : scoped.length;
  const desc = lang === "ar"
    ? `تسوّق ${title} من ${t(site.storeName, lang)}: ${productCount(shownCount, lang)}${topBrands ? ` من ${topBrands}` : ""} — ${t(site.tagline, lang)}`
    : `Shop ${title} at ${t(site.storeName, lang)}: ${productCount(shownCount, lang)}${topBrands ? ` from ${topBrands}` : ""} — ${t(site.tagline, lang)}`;
  const path = single ? `collections/${slug}?${brandQ ? "brand" : "goal"}=${encodeURIComponent(brandQ || goalQ)}` : `collections/${slug}`;
  const meta = shareMeta(lang, `${title} | ${t(site.storeName, lang)}`, desc, path, undefined, "website", t(site.storeName, lang));
  // قسم/ماركة بلا منتجات: صفحة «لا نتائج» برّه الفهرسة (الشرائح زي ما هي).
  return scoped.length === 0 ? { ...meta, robots: { index: false, follow: true } } : meta;
}

export default async function Collection({ params, searchParams }: { params: { lang: string; slug: string }; searchParams?: Record<string, string | string[] | undefined> }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  const [cats, site, { items }] = await Promise.all([store.getCategories(), getSiteContent(), store.listProducts({})]);
  const tr = makeTr(site.texts);
  const slug = params.slug.toLowerCase();
  const cat = cats.find((c) => c.slug === slug);
  if (slug !== "all" && !cat) notFound();
  // نفس نطاق الميتا: صفحة ماركة/هدف واحدة عنوانها وItemList بتاعها على
  // منتجاتها هي، مش «كل المنتجات» وأول ٣٠ من الكتالوج (continue21).
  const one = (k: string) => { const v = searchParams?.[k]; return typeof v === "string" && v ? v : ""; };
  const brandQ = one("brand"); const goalQ = one("goal");
  const filterKeys = Object.keys(searchParams ?? {}).filter((k) => searchParams?.[k]);
  const single = filterKeys.length === 1 && (brandQ || goalQ);
  const inCat = cat ? items.filter((p) => p.categoryId === cat.id) : items;
  const scoped = brandQ ? inCat.filter((p) => p.brand === brandQ) : goalQ ? inCat.filter((p) => p.goals.includes(goalQ)) : inCat;
  const catItems = scoped.slice(0, 30);
  const title = brandQ ? brandQ : goalQ ? (goals[goalQ]?.[lang] ?? (cat ? t(cat.name, lang) : tr("all", lang))) : cat ? t(cat.name, lang) : tr("all", lang);
  const crumbPath = single ? `${lang}/collections/${slug}?${brandQ ? "brand" : "goal"}=${encodeURIComponent(brandQ || goalQ)}` : `${lang}/collections/${slug}`;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd([
        { name: tr("home", lang), path: lang },
        { name: title, path: crumbPath },
      ])).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "ItemList",
        itemListElement: catItems.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/${lang}/products/${p.slug}/`, name: t(p.name, lang) })),
      }).replace(/</g, "\\u003c") }} />
      <section className="bg-brand-darker py-10 text-white">
        <div className="container-x">
          <p className="dd-crumb mb-2 text-xs text-white/60"><Link prefetch={false} href={`/${lang}`} className="inline-flex min-h-11 items-center">{tr("home", lang)}</Link> / {title}</p>
          <h1 className="text-3xl font-black sm:text-4xl">{title}</h1>
          <div className="dd-chip-rail no-scrollbar mt-5 flex gap-2 overflow-x-auto overscroll-x-contain py-1.5">
            <Link prefetch={false} href={`/${lang}/collections/all`} aria-current={!cat && !brandQ && !goalQ ? "page" : undefined} data-chip-active={!cat && !brandQ && !goalQ ? "1" : undefined} className={`whitespace-nowrap rounded-full border px-4 py-2.5 text-sm font-bold ${!cat && !brandQ && !goalQ ? "border-brand-accent bg-brand-accent text-black" : "border-white/30"}`}>{tr("all", lang)}</Link>
            {cats.map((c) => <Link prefetch={false} key={c.id} href={`/${lang}/collections/${c.slug}`} aria-current={cat?.id === c.id ? "page" : undefined} data-chip-active={cat?.id === c.id ? "1" : undefined} className={`whitespace-nowrap rounded-full border px-4 py-2.5 text-sm font-bold ${cat?.id === c.id ? "border-brand-accent bg-brand-accent text-black" : "border-white/30"}`}>{t(c.name, lang)}</Link>)}
          </div>
        </div>
      </section>
      <ActiveChipScroll /><div className="container-x py-8"><Suspense fallback={<ListingSkeleton lang={lang} />}><Listing lang={lang} category={cat?.slug} flatVariants={slug === "all"} /></Suspense></div>
    </>
  );
}
