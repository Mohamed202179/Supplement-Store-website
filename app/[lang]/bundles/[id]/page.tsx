import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Boxes, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import BundleBuy from "@/components/BundleBuy";
import BundleInside from "@/components/BundleInside";
import BundleArt from "@/components/BundleArt";
import BundleGallery from "@/components/BundleGallery";
import { getSiteContent } from "@/lib/site";
import { bundleAvailable, bundleImages, bundlePartsValue, bundleSaving, loadBundleCached } from "@/lib/pricing";
import { isLang, makeTr } from "@/lib/i18n";
import { arContentUnits, arDigitsText, money, num, productCount, t } from "@/lib/format";
import { breadcrumbLd, clip, shareMeta, SITE_URL } from "@/lib/seo";
import { shareImage } from "@/lib/images";
import type { Lang } from "@/lib/types";

// صفحة باندل واحدة: الصور، اللي جواه، السعر القديم مشطوب، والتوفير.
// ISR ٦٠ ثانية زي صفحة المنتج وقائمة الباكدجات (تخفيف 2026-12-30):
// كانت force-dynamic فكل زيارة رندر سيرفر كامل. تعديل الأدمن يبان
// خلال دقيقة، والطلب نفسه بيتحقق من السعر والمخزون الحقيقيين وقت الإرسال.
export const revalidate = 60;

export async function generateMetadata({ params }: { params: { lang: string; id: string } }) {
  const lang: Lang = isLang(params.lang) ? params.lang : "ar";
  const [b, site] = await Promise.all([loadBundleCached(params.id), getSiteContent()]);
  if (!b) return { title: `${lang === "ar" ? "الباندل مش موجود" : "Bundle not found"} | ${t(site.storeName, lang)}`, robots: { index: false, follow: false } };
  const name = lang === "ar" ? (b.name_ar || b.name_en) : (b.name_en || b.name_ar);
  const ownDesc = lang === "ar" ? (b.description_ar || b.description_en) : (b.description_en || b.description_ar);
  const desc = clip(ownDesc || (lang === "ar"
    ? `باندل فيه ${b.items.map((i) => i.name).join(" و")} بسعر واحد من ${t(site.storeName, lang)}.`
    : `A bundle with ${b.items.map((i) => i.name).join(" and ")} at one price from ${t(site.storeName, lang)}.`));
  const image = bundleImages(b)[0] || b.items.find((i) => i.image_url)?.image_url || undefined;
  return shareMeta(lang, `${name} | ${t(site.storeName, lang)}`, desc, `bundles/${b.id}`, image, "product", t(site.storeName, lang));
}

export default async function BundlePage({ params }: { params: { lang: string; id: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  const ar = lang === "ar";
  const b = await loadBundleCached(params.id);
  if (!b) notFound();

  const site = await getSiteContent();
  const tr = makeTr(site.texts);
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const name = ar ? (b.name_ar || b.name_en) : (b.name_en || b.name_ar);
  const description = ar ? (b.description_ar || b.description_en) : (b.description_en || b.description_ar);
  const images = bundleImages(b);
  const parts = bundlePartsValue(b);
  const price = Number(b.price);
  const saving = bundleSaving(b);
  const pct = parts > 0 ? Math.round((saving / parts) * 100) : 0;
  const available = bundleAvailable(b);
  // JSON-LD زي صفحات المنتج (كانت ناقصة في الباندلز): نفس السعر والتوفر
  // المعروضين، من غير تقييم مخترع.
  // صور JSON-LD بنسخة المشاركة w1200 ومن غير تكرار، بنفس ترتيب المعروض.
  const jsonImages = [...new Set((images.length ? images : b.items.map((i) => i.image_url).filter(Boolean)).map((u) => shareImage(u as string)).filter(Boolean))];
  const jsonDesc = description || (ar
    ? `باندل فيه ${b.items.map((i) => i.name).join(" و")} بسعر واحد.`
    : `A bundle with ${b.items.map((i) => i.name).join(" and ")} at one price.`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description: clip(jsonDesc, 500),
    ...(jsonImages.length ? { image: jsonImages } : {}),
    ...(Number.isFinite(price) && price > 0 ? { offers: {
      "@type": "Offer",
      priceCurrency: "EGP",
      price,
      availability: available > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${SITE_URL}/${lang}/bundles/${b.id}/`,
    } } : {}),
  };

  return (
    <div className="container-x py-6">
      <meta property="og:type" content="product" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd([
        { name: tr("home", lang), path: lang },
        { name: ar ? "الباكدجات" : "Bundles", path: `${lang}/bundles` },
        { name, path: `${lang}/bundles/${b.id}` },
      ])).replace(/</g, "\\u003c") }} />
      <p className="dd-crumb mb-4 text-xs text-neutral-500">
        <Link prefetch={false} href={`/${lang}`}>{tr("home", lang)}</Link> /{" "}
        <Link prefetch={false} href={`/${lang}/bundles`}>{ar ? "الباكدجات" : "Bundles"}</Link> / {name}
      </p>

      <div className="grid gap-6 md:grid-cols-2 md:gap-8">
        {/* الصور: المختارة كبيرة والمصغّرات أزرار بتبدّلها (BundleGallery) */}
        <BundleGallery images={images} name={name} lang={lang} fallback={<BundleArt items={b.items} size="hero" />}>
          {saving > 0 && (
            <span className="absolute end-3 top-3 rounded-full bg-brand-accent px-3 py-1.5 text-xs font-black text-black shadow">
              {ar ? `وفّر ${num(pct, lang)}٪` : `Save ${pct}%`}
            </span>
          )}
          {available <= 0 && (
            <span className="absolute inset-0 flex items-center justify-center bg-white/75 text-base font-black text-neutral-700">
              {ar ? "نفد المخزون" : "Sold out"}
            </span>
          )}
        </BundleGallery>

        {/* التفاصيل */}
        <div className="space-y-5">
          <div>
            <p className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-black text-brand-700">
              <Boxes size={14} /> {ar ? "باندل" : "Bundle"}
            </p>
            <h1 className="mt-2 text-2xl font-black leading-snug sm:text-3xl">{name}</h1>
          </div>

          <div className="rounded-2xl border-2 border-brand-100 bg-brand-50/40 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <b className="text-3xl font-black text-brand-700">{money(price, lang)}</b>
              {parts > price && <span className="text-lg text-neutral-500 line-through">{money(parts, lang)}</span>}
              {saving > 0 && (
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-black text-brand-700">
                  {ar ? `بتوفر ${money(saving, lang)}` : `You save ${money(saving, lang)}`}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              {ar ? `${productCount(b.items.length, lang)} مع بعض بسعر واحد.` : `${b.items.length} products together at one price.`}
            </p>
          </div>

          <BundleBuy b={b} lang={lang} available={available} />

          <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
            <div className="rounded-lg bg-neutral-50 p-3"><ShieldCheck className="mx-auto mb-1 text-brand-600" size={18} />{tr("trust1", lang)}</div>
            <div className="rounded-lg bg-neutral-50 p-3"><Truck className="mx-auto mb-1 text-brand-600" size={18} />{tr("trust2", lang)}</div>
            <div className="rounded-lg bg-neutral-50 p-3"><RotateCcw className="mx-auto mb-1 text-brand-600" size={18} />{tr("trust3", lang)}</div>
          </div>

          {description && (
            <div>
              <h2 className="mb-2 text-sm font-black">{ar ? "عن الباندل" : "About this bundle"}</h2>
              <p className="whitespace-pre-line text-sm text-neutral-700">{arDigitsText(arContentUnits(description, lang), lang)}</p>
            </div>
          )}
        </div>
      </div>

      {/* اللي جوه الباندل */}
      <section className="mt-10">
        <h2 className="h-section mb-4 !text-xl">{ar ? "اللي جوه الباندل" : "What's inside"}</h2>
        <BundleInside items={b.items} lang={lang} parts={parts} price={price} />
      </section>

      <div className="mt-8">
        <Link prefetch={false} href={`/${lang}/bundles`} className="btn btn-outline">
          {ar ? "كل الباكدجات" : "All bundles"} <Arrow size={16} />
        </Link>
      </div>
    </div>
  );
}
