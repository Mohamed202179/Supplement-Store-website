import Link from "next/link";
import ProductImage from "./ProductImage";
import { money, num, t } from "@/lib/format";
import { tr, type TextOverrides } from "@/lib/i18n";
import type { Lang, Product } from "@/lib/types";

// كارت «الأكثر مبيعًا» بشكل القالب الجديد: إطار أبيض بحواف ٢٤، صورة على ستيدج فاتح
// بظل ناعم، براند + اسم + سعر + سطر تفاصيل رمادي + زرار بنفسجي مستدير بأيقونة سلة.
// من غير نجوم تقييم ولا شارة على الصورة ولا «من» قبل السعر — زي القالب بالظبط.
// الكارت ده مستخدم في قسم الأكثر مبيعًا بس، وباقي كروت الموقع زي ما هي.
export default function DdProductCard({ p, lang, texts, priority = false }: { p: Product; lang: Lang; texts?: TextOverrides; priority?: boolean }) {
  const out = !p.variants.some((v) => v.stock > 0);
  const flavorText = (p.variants.find((v) => v.flavor)?.flavor?.[lang] as string | undefined) ?? "";
  const sizeText = (p.variants[0]?.size ?? "").trim();
  const metaParts = [sizeText ? { text: sizeText, ltr: true } : null, flavorText ? { text: flavorText, ltr: false } : null].filter(Boolean) as { text: string; ltr: boolean }[];
  const href = `/${lang}/products/${p.slug}`;
  // نسبة الخصم: من السعر القديم وسعر البيع. بتظهر شارة صغيرة على الصورة بنفس
  // شكل شارات الموقع (dd-pc-badge)، والسعر القديم مشطوب جنب الجديد.
  const off = p.compareAt && p.compareAt > p.price ? Math.round((1 - p.price / p.compareAt) * 100) : 0;
  return (
    <article className="dd-pc">
      <Link href={href} className="dd-pc-media" aria-label={t(p.name, lang)} tabIndex={-1}
        data-off={off > 0 ? (lang === "ar" ? `وفّر ${num(off, lang)}٪` : `Save ${off}%`) : undefined}>
        {off > 0 && <span className="dd-pc-badge">−{num(off, lang)}{lang === "ar" ? "٪" : "%"}</span>}
        <span className="dd-pc-visual">
          <ProductImage p={p} size="card" priority={priority} className="dd-pc-img" />
        </span>
      </Link>
      <div className="dd-pc-body">
        <small className="dd-pc-brand">{p.brand}</small>
        <Link href={href} className="dd-pc-title">{t(p.name, lang)}</Link>
        <div className="dd-pc-price">
          <strong>{money(p.price, lang)}</strong>
          {off > 0 ? <span className="dd-pc-off-txt">−{num(off, lang)}{lang === "ar" ? "٪" : "%"}</span> : null}
          {p.compareAt ? <del>{money(p.compareAt, lang)}</del> : null}
        </div>
        {metaParts.length ? <small className="dd-pc-meta">{metaParts.map((seg, i) => <span key={i} className="dd-pc-seg" dir={seg.ltr ? "ltr" : undefined}>{i > 0 ? " · " : ""}{seg.text}</span>)}</small> : null}
        <span className={`dd-pc-btn${out ? " is-out" : ""}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 3h2l2.4 12.4A2 2 0 0 0 9.4 17h7.9a2 2 0 0 0 2-1.6L21 7H6M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
          </svg>
          {out ? tr("outOfStock", lang, texts) : tr("addToCart", lang, texts)}
        </span>
      </div>
    </article>
  );
}
