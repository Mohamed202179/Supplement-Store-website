import IntentLink from "./IntentLink";
import ProductImage from "./ProductImage";
import { money, num, t } from "@/lib/format";
import { tr, type TextOverrides } from "@/lib/i18n";
import { cardLabel, localizeFlavor, localizeSizeLabel, nameStartsWithBrand, neutralLabel, pickVariant, variantImage } from "@/lib/variantPick";
import CardAddButton, { type CardAddLine } from "./CardAddButton";
import type { Lang, Product } from "@/lib/types";

// كارت «الأكثر مبيعًا» بشكل القالب الجديد: إطار أبيض بحواف ٢٤، صورة على ستيدج فاتح
// بظل ناعم، براند + اسم + سعر + سطر تفاصيل رمادي + زرار بنفسجي مستدير بأيقونة سلة.
// من غير نجوم تقييم ولا شارة على الصورة ولا «من» قبل السعر — زي القالب بالظبط.
// الكارت ده مستخدم في قسم الأكثر مبيعًا بس، وباقي كروت الموقع زي ما هي.
// فتح المنتج كان تقيل عشان مفيش تجهيز قبل الضغطة (شكوى محمد
// 2026-12-29). أول كروت ظاهرة بتتجهز تلقائيًا، وباقي الكروت عند أول
// نية (لمسة/مرور/تركيز) — شوف IntentLink.
export default function DdProductCard({ p, lang, texts, priority = false, prefetch }: { p: Product; lang: Lang; texts?: TextOverrides; priority?: boolean; prefetch?: boolean }) {
  const out = !p.variants.some((v) => v.stock > 0);
  // الكارت بيتكلم عن نوع واحد بس: أرخص نوع متاح. صورته واسمه وسعره كلهم منه،
  // عشان ما يحصلش إن الكارت يعرض سعر نوع واسم نوع تاني.
  const chosen = pickVariant(p);
  const shownPrice = chosen?.price ?? p.price;
  const labelText = cardLabel(p, chosen, lang);
  const metaParts = labelText ? [{ text: labelText, ltr: false }] : [];
  // كارت نوع واحد بيفتح صفحة المنتج على نفس النوع (?v=)، عشان الصورة والسعر
  // اللي على الكارت هما اللي يلاقيهم العميل جوه.
  const href = `/${lang}/products/${p.slug}${p.cardVariant ? `?v=${encodeURIComponent(p.cardVariant)}` : ""}`;
  // نسبة الخصم: من السعر القديم وسعر البيع. بتظهر شارة صغيرة على الصورة بنفس
  // شكل شارات الموقع (dd-pc-badge)، والسعر القديم مشطوب جنب الجديد.
  // المشطوب والشارة من النوع المعروض نفسه، بنفس قاعدة صفحة المنتج
  // (AddToCart): عرض النوع أولًا، وسعر المنتج بس لما النوع هو الأرخص
  // المعروض. قبل كده الكارت كان بيقرأ مشطوب المنتج بس، فمنتج عرضه على
  // نوع مش الأرخص كان بيبان في الكتالوج من غير مشطوب/شارة وصفحة المنتج
  // توريهم (Big Man Creatine، فحص 2026-12-27). الأسعار ما اتغيرتش.
  const was = chosen?.compareAt ?? (chosen && chosen.price === p.price ? p.compareAt : undefined);
  const off = was && was > shownPrice ? Math.round((1 - shownPrice / was) * 100) : 0;
  // مؤشر «كمية محدودة»: إجمالي المتبقي من كل الأنواع ١ أو ٢. كارت النوع
  // الواحد في «كل المنتجات» بيتحسب على نوعه بس لأنه نوعه الوحيد في الكارت.
  const remaining = p.variants.reduce((n, v) => n + Math.max(0, v.stock), 0);
  const low = remaining > 0 && remaining <= 2;
  // هجين الزرار: نوع واحد متاح = إضافة حقيقية بنفس نوع الكارت وسعره وصورته
  // (نفس سطر سلة صفحة المنتج). أكتر من نوع متاح = «اختر النوع» لصفحة المنتج.
  const available = p.variants.filter((v) => v.stock > 0);
  const only = available.length === 1 ? available[0] : null;
  const line: CardAddLine | null = only ? {
    variantId: only.id,
    slug: p.slug,
    name: t(p.name, lang),
    variant: [only.flavor ? localizeFlavor(t(only.flavor, lang), lang) : (p.variants.length > 1 ? neutralLabel(lang) : ""), localizeSizeLabel(only.size, lang)].filter(Boolean).join(" / "),
    price: only.price,
    maxQty: only.stock,
    categoryId: p.categoryId,
    brand: p.brand,
    image: variantImage(p, only) || undefined,
  } : null;
  return (
    <article className="dd-pc">
      <IntentLink href={href} prefetch={prefetch} className="dd-pc-media" ariaHidden tabIndex={-1}>
        {out
          ? <span className="dd-pc-badge is-out">{tr("outOfStock", lang, texts)}</span>
          : off > 0 && <span className="dd-pc-badge" dir="ltr">−{num(off, lang)}{lang === "ar" ? "٪" : "%"}</span>}
        {low && <span className="dd-pc-badge is-low">{tr("lowStock", lang, texts)}</span>}
        <span className="dd-pc-visual">
          <ProductImage p={{ ...p, image: variantImage(p, chosen) }} size="card" priority={priority} alt="" className="dd-pc-img" />
        </span>
      </IntentLink>
      <div className="dd-pc-body">
        {p.brand && !nameStartsWithBrand(t(p.name, lang), p.brand) ? <small className="dd-pc-brand">{p.brand}</small> : <small className="dd-pc-brand" aria-hidden="true" />}
        <h3 className="dd-pc-title"><IntentLink href={href} prefetch={prefetch}>{t(p.name, lang)}</IntentLink></h3>
        {(out || low || off > 0) && <span className="sr-only">{out ? tr("outOfStock", lang, texts) : [off > 0 ? (lang === "ar" ? `خصم ${num(off, lang)}٪` : `${off}% off`) : "", low ? tr("lowStock", lang, texts) : ""].filter(Boolean).join(" — ")}</span>}
        <div className="dd-pc-price">
          <strong>{money(shownPrice, lang)}</strong>
          {was && was > shownPrice ? <del>{money(was, lang)}</del> : null}
        </div>
        {metaParts.length ? <small className="dd-pc-meta">{metaParts.map((seg, i) => <span key={i} className="dd-pc-seg" dir={seg.ltr ? "ltr" : undefined}>{i > 0 ? " · " : ""}{seg.text}</span>)}</small> : null}
        <CardAddButton
          href={href}
          name={t(p.name, lang)}
          line={line}
          addLabel={tr("addToCart", lang, texts)}
          chooseLabel={tr("chooseOpts", lang, texts)}
          outLabel={out ? tr("outOfStock", lang, texts) : null}
          addedLabel={tr("addedToCart", lang, texts)}
          atCapLabel={lang === "ar" ? "أقصى كمية في السلة" : "Max in cart"}
          prefetch={prefetch}
        />
      </div>
    </article>
  );
}
