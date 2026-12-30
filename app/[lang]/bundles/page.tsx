import { notFound } from "next/navigation";
import Link from "next/link";
import { Boxes } from "lucide-react";
import BundleCard from "@/components/BundleCard";
import BundleCarousel from "@/components/BundleCarousel";
import { getSiteContent } from "@/lib/site";
import { loadBundles } from "@/lib/pricing";
import { isLang, makeTr } from "@/lib/i18n";
import { t } from "@/lib/format";
import type { Metadata } from "next";
import { breadcrumbLd, shareMeta } from "@/lib/seo";
import type { Lang } from "@/lib/types";

// صفحة الباكدجات: كل الباكدجات المنشورة على الموقع في مكان واحد.
// الباكدج المسودة (is_active = false) مش بتظهر هنا، والـview بيرجّع المنشور بس.
// التصميم من القالب الجديد: عنوان الصفحة، وكاروسيل الكروت اللي بيتحرك بالكارت الكامل.
export const revalidate = 60;

export async function generateMetadata({ params }: { params: { lang: string } }): Promise<Metadata> {
  const lang: Lang = isLang(params.lang) ? params.lang : "ar";
  const [site, bundles] = await Promise.all([getSiteContent(), loadBundles(60)]);
  const title = lang === "ar" ? "الباكدجات" : "Bundles";
  const desc = lang === "ar" ? "باكدجات مكملات جاهزة لهدفك: منتجات مع بعض بسعر واحد، وبتوصل زي أي طلب." : "Ready-made supplement bundles for your goal: products together at one price, delivered like any order.";
  const meta = shareMeta(lang, `${title} | ${t(site.storeName, lang)}`, desc, "bundles", undefined, "website", t(site.storeName, lang));
  return bundles.length ? meta : { ...meta, robots: { index: false, follow: true } };
}

export default async function BundlesPage({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  const ar = lang === "ar";
  const [site, bundles] = await Promise.all([getSiteContent(), loadBundles(60)]);
  const tr = makeTr(site.texts);

  return (
    <div className="container-x py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd([
        { name: tr("home", lang), path: lang },
        { name: ar ? "الباكدجات" : "Bundles", path: `${lang}/bundles` },
      ])).replace(/</g, "\\u003c") }} />
      <p className="dd-crumb mb-4 text-xs text-neutral-500">
        <Link prefetch={false} href={`/${lang}`}>{tr("home", lang)}</Link> / {ar ? "الباكدجات" : "Bundles"}
      </p>

      <div className="dd-bhead">
        <span className="dd-bhead-icon">
          <Boxes size={22} />
        </span>
        <div className="dd-bhead-text">
          <h1 className="dd-btitle">{ar ? "الباكدجات" : "Bundles"}</h1>
          <p className="dd-bsub">
            {ar ? "منتجات مع بعض بسعر أقل — بتوصل زي أي طلب." : "Products together for less — delivered like any order."}
          </p>
        </div>
      </div>

      {bundles.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-neutral-500">
          {ar ? "مفيش باكدجات متاحة دلوقتي." : "No bundles available right now."}
        </p>
      ) : (
        <>
          <h2 className="sr-only">{ar ? "كل الباكدجات" : "All bundles"}</h2>
          <BundleCarousel count={bundles.length} lang={lang}>
          {bundles.map((b, idx) => (
            <BundleCard key={b.id} b={b} lang={lang} priority={idx < 2} prefetch={idx < 4 ? undefined : false} />
          ))}
          </BundleCarousel>
        </>
      )}
    </div>
  );
}
