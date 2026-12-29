import IntentLink from "./IntentLink";
import { Star } from "lucide-react";
import ProductImage from "./ProductImage";
import DdProductCard from "./DdProductCard";
import { brand } from "@/lib/brand";
import { money, t, num } from "@/lib/format";
import { tr, type TextOverrides } from "@/lib/i18n";
import { pickVariant, variantImage } from "@/lib/variantPick";
import type { Lang, Product } from "@/lib/types";

// الكارت بيترسم من السيرفر ومن المتصفح، فبياخد نصوص المتجر كخاصية بدل ما يستخدم hook.
export default function ProductCard({ p, lang, texts, priority = false, prefetch }: { p: Product; lang: Lang; texts?: TextOverrides; priority?: boolean; prefetch?: boolean }) {
  // ديلي دوز: كل كروت المنتجات بقت بشكل كارت القالب الجديد (زي قسم الأكثر مبيعًا).
  // باقي البراندات على الكارت القديم زي ما هو.
  if (brand.slug === "daily_dose") return <DdProductCard p={p} lang={lang} texts={texts} priority={priority} prefetch={prefetch} />;
  const out = !p.variants.some((v) => v.stock > 0);
  const multi = p.variants.length > 1;
  // نفس قاعدة كارت القالب: سعر وصورة أرخص نوع متاح.
  const chosen = pickVariant(p);
  const shownPrice = chosen?.price ?? p.price;
  // نفس قاعدة كارت ديلي دوز وصفحة المنتج: مشطوب النوع المعروض.
  const was = chosen?.compareAt ?? (chosen && chosen.price === p.price ? p.compareAt : undefined);
  const remaining = p.variants.reduce((n, v) => n + Math.max(0, v.stock), 0);
  const low = remaining > 0 && remaining <= 2;
  const badge = out ? tr("outOfStock", lang, texts) : low ? tr("lowStock", lang, texts) : p.badge === "sale" ? tr("sale", lang, texts) : p.badge === "new" ? tr("newB", lang, texts) : p.badge === "best" ? tr("best", lang, texts) : null;
  return (
    <IntentLink href={`/${lang}/products/${p.slug}${p.cardVariant ? `?v=${encodeURIComponent(p.cardVariant)}` : ""}`} prefetch={prefetch} className="group flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white transition lift hover:border-neutral-900">
      <div className="relative">
        <ProductImage p={{ ...p, image: variantImage(p, chosen) }} size="card" priority={priority} alt="" className="aspect-square w-full transition group-hover:scale-[1.03]" />
        {badge && <span className={`absolute top-2 start-2 rounded px-2 py-0.5 text-[11px] font-extrabold ${out ? "bg-neutral-800 text-white" : low ? "bg-amber-100 text-amber-800" : p.badge === "sale" ? "bg-red-600 text-white" : "bg-brand-accent text-black"}`}>{badge}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug">{t(p.name, lang)}</h3>
        <div className="flex items-center gap-1 text-xs text-neutral-500"><Star size={12} className="fill-amber-400 text-amber-400" />{num(p.rating, lang)} ({num(p.reviews, lang)})</div>
        <div className="mt-auto flex items-baseline gap-2 pt-1">
          {multi && <span className="text-xs text-neutral-500">{tr("fromPrice", lang, texts)}</span>}
          <span className="text-base font-extrabold">{money(shownPrice, lang)}</span>
          {was && was > shownPrice && <span className="text-xs text-neutral-500 line-through">{money(was, lang)}</span>}
        </div>
        <span className={`btn mt-2 w-full py-2 text-xs ${out ? "bg-neutral-200 text-neutral-500" : "btn-primary"}`}>{out ? tr("outOfStock", lang, texts) : multi ? tr("chooseOpts", lang, texts) : tr("addToCart", lang, texts)}</span>
      </div>
    </IntentLink>
  );
}
