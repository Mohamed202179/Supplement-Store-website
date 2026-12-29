import Link from "next/link";
import { notFound } from "next/navigation";
import BundleInside from "@/components/BundleInside";
import BundleArt from "@/components/BundleArt";
import { bundlePartsValue, bundleSaving, loadBundle, type SiteBundle } from "@/lib/pricing";
import { money } from "@/lib/format";
import type { Lang } from "@/lib/types";
import { isLang } from "@/lib/i18n";

// معاينة صفحة الباكدج للعميل بالخصم على كل منتج.
// بتقرا باكدج حقيقي من القاعدة (نفس اللي الموقع بيعرضه) وبتخد خصومات تجريبية
// على المنتجات عشان يبان شكل «قبل/بعد» قبل ما يتنفذ أي تغيير على البيانات.
// صفحة معاينة بس — مش جزء من الموقع ومش بتتنشر.
export const dynamic = "force-dynamic";
// معاينة داخلية بخصومات تجريبية: ممنوع فهرستها أو وصول عميل لها كصفحة
// متجر. noindex هنا + استثناء في robots.
export const metadata = { robots: { index: false, follow: false } };

const PREVIEW_ID = process.env.PREVIEW_BUNDLE_ID || "794bd4dc-17eb-4c19-a1a2-4263d7305bee";
const SAMPLE_DISCOUNTS = [200, 75, 300];

export default async function BundlePreviewPage({ params }: { params: { lang: string } }) {
  const b = await loadBundle(PREVIEW_ID);
  if (!b) notFound();

  const lang: Lang = isLang(params.lang) ? params.lang : "ar";
  const ar = lang === "ar";

  const items = b.items.map((it, i) => ({
    ...it,
    discount: Math.min(SAMPLE_DISCOUNTS[i % SAMPLE_DISCOUNTS.length], Number(it.price ?? 0) * Number(it.qty)),
  }));
  const parts = items.reduce((s, i) => s + Number(i.price ?? 0) * Number(i.qty), 0);
  const itemsDiscount = items.reduce((s, i) => s + Number(i.discount ?? 0), 0);
  const price = Math.max(0, parts - itemsDiscount);
  const preview: SiteBundle = { ...b, items, price };
  const saving = bundleSaving(preview);
  const pct = parts > 0 ? Math.round((saving / parts) * 100) : 0;

  return (
    <div className="container-x py-6">
      <p className="mb-4 text-xs text-neutral-500">
        <Link href={`/${lang}`}>{ar ? "الرئيسية" : "Home"}</Link> /{" "}
        <Link href={`/${lang}/bundles`}>{ar ? "الباكدجات" : "Bundles"}</Link> / {b.name_ar}
      </p>

      <div className="grid gap-6 md:grid-cols-2 md:gap-8">
        <div className="relative aspect-square overflow-hidden rounded-2xl border-2 border-neutral-200 bg-neutral-50">
          {b.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={b.image_url} alt={b.name_ar} className="h-full w-full object-cover" />
          ) : (
            <BundleArt items={b.items} size="hero" />
          )}
          {saving > 0 && (
            <span className="absolute end-3 top-3 rounded-full bg-brand-accent px-3 py-1.5 text-xs font-black text-black shadow">
              {ar ? `وفّر ${pct}%` : `Save ${pct}%`}
            </span>
          )}
        </div>

        <div className="space-y-5">
          <div>
            <p className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-black text-brand-700">
              {ar ? "باندل" : "Bundle"}
            </p>
            <h1 className="mt-2 text-2xl font-black leading-snug sm:text-3xl">{b.name_ar}</h1>
          </div>

          <div className="rounded-2xl border-2 border-brand-100 bg-brand-50/40 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <b className="text-3xl font-black text-brand-700">{money(price, lang)}</b>
              {parts > price && <span className="text-lg text-neutral-400 line-through">{money(parts, lang)}</span>}
              {saving > 0 && (
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-black text-brand-700">
                  {ar ? `بتوفر ${money(saving, lang)}` : `You save ${money(saving, lang)}`}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              {ar ? `${items.length} منتجات مع بعض بسعر واحد.` : `${items.length} products together at one price.`}
            </p>
          </div>
        </div>
      </div>

      <section className="mt-10">
        <h2 className="h-section mb-4 !text-xl">{ar ? "اللي جوه الباندل" : "What's inside"}</h2>
        <BundleInside items={items} lang={lang} parts={bundlePartsValue(preview)} price={price} />
      </section>
    </div>
  );
}
