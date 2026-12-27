import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Boxes, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import BundleBuy from "@/components/BundleBuy";
import BundleArt from "@/components/BundleArt";
import { getSiteContent } from "@/lib/site";
import { bundleAvailable, bundleImages, bundlePartsValue, bundleSaving, loadBundle } from "@/lib/pricing";
import { isLang, makeTr } from "@/lib/i18n";
import { money, t } from "@/lib/format";
import { clip, shareMeta } from "@/lib/seo";
import type { Lang } from "@/lib/types";

// صفحة باندل واحدة: الصور، اللي جواه، السعر القديم مشطوب، والتوفير.
// بتقرا مباشرة من غير كاش، فأي تغيير من شاشة الإدارة بيبان على طول.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { lang: string; id: string } }) {
  const lang: Lang = isLang(params.lang) ? params.lang : "ar";
  const [b, site] = await Promise.all([loadBundle(params.id), getSiteContent()]);
  if (!b) return {};
  const name = lang === "ar" ? (b.name_ar || b.name_en) : (b.name_en || b.name_ar);
  const desc = clip((lang === "ar" ? (b.description_ar || b.description_en) : (b.description_en || b.description_ar)) || t(site.tagline, lang));
  return shareMeta(lang, `${name} | ${t(site.storeName, lang)}`, desc, `bundles/${b.id}`, bundleImages(b)[0]);
}

export default async function BundlePage({ params }: { params: { lang: string; id: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  const ar = lang === "ar";
  const b = await loadBundle(params.id);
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

  return (
    <div className="container-x py-6">
      <p className="mb-4 text-xs text-neutral-500">
        <Link href={`/${lang}`}>{tr("home", lang)}</Link> /{" "}
        <Link href={`/${lang}/bundles`}>{ar ? "الباكدجات" : "Bundles"}</Link> / {name}
      </p>

      <div className="grid gap-6 md:grid-cols-2 md:gap-8">
        {/* الصور: الأساسية كبيرة، والباقي تحتها */}
        <div className="space-y-3">
          <div className="relative aspect-square overflow-hidden rounded-2xl border-2 border-neutral-200 bg-neutral-50">
            {images[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={images[0]} alt={name} className="h-full w-full object-cover" />
            ) : (
              <BundleArt items={b.items} size="hero" />
            )}
            {saving > 0 && (
              <span className="absolute end-3 top-3 rounded-full bg-brand-accent px-3 py-1.5 text-xs font-black text-black shadow">
                {ar ? `وفّر ${pct}%` : `Save ${pct}%`}
              </span>
            )}
            {available <= 0 && (
              <span className="absolute inset-0 flex items-center justify-center bg-white/75 text-base font-black text-neutral-700">
                {ar ? "نفد المخزون" : "Sold out"}
              </span>
            )}
          </div>
          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {images.slice(0, 8).map((url, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={url}
                  src={url}
                  alt=""
                  className={`aspect-square w-full rounded-lg border-2 object-cover ${i === 0 ? "border-brand-600" : "border-neutral-200"}`}
                />
              ))}
            </div>
          )}
        </div>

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
              {parts > price && <span className="text-lg text-neutral-400 line-through">{money(parts, lang)}</span>}
              {saving > 0 && (
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-black text-brand-700">
                  {ar ? `بتوفر ${money(saving, lang)}` : `You save ${money(saving, lang)}`}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              {ar ? `${b.items.length} منتجات مع بعض بسعر واحد.` : `${b.items.length} products together at one price.`}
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
              <p className="whitespace-pre-line text-sm text-neutral-700">{description}</p>
            </div>
          )}
        </div>
      </div>

      {/* اللي جوه الباندل */}
      <section className="mt-10">
        <h2 className="h-section mb-4 !text-xl">{ar ? "اللي جوه الباندل" : "What's inside"}</h2>
        <ul className="divide-y rounded-2xl border">
          {b.items.map((it) => (
            <li key={it.product_id} className="flex items-center gap-3 p-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border bg-white">
                {it.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.image_url} alt="" loading="lazy" className="h-full w-full object-contain" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-lg font-black text-neutral-300">{it.name.slice(0, 1)}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold"><Link href={`/${lang}/search?q=${encodeURIComponent(it.name)}`} className="hover:text-brand-600 hover:underline">{it.name}</Link></p>
                <p className="text-xs text-neutral-500">
                  {ar ? "الكمية" : "Qty"}: {it.qty}
                  {Number(it.price ?? 0) > 0 && <> · {money(Number(it.price), lang)}</>}
                </p>
              </div>
              {Number(it.price ?? 0) > 0 && (
                <span className="shrink-0 text-sm text-neutral-400 line-through">{money(Number(it.price) * Number(it.qty), lang)}</span>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-neutral-500">
          {ar
            ? "سعر المنتجات دي لوحدها " : "These products on their own cost "}
          <b>{money(parts, lang)}</b>
          {ar ? `، والباندل ب ${money(price, lang)}.` : `, the bundle is ${money(price, lang)}.`}
        </p>
      </section>

      <div className="mt-8">
        <Link href={`/${lang}/bundles`} className="btn btn-outline">
          {ar ? "كل الباكدجات" : "All bundles"} <Arrow size={16} />
        </Link>
      </div>
    </div>
  );
}
