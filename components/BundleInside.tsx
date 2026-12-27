import Link from "next/link";
import type { Lang } from "@/lib/types";
import type { BundlePart } from "@/lib/pricing";

// «اللي جوه الباندل» على صفحة الباكدج.
// كل منتج بيوري سعره قبل الخصم مشطوب وجنبه سعره بعد خصمه هو (خصم المنتج
// اللي المالك حاطه في الـ POS)، والفرق بيتحسب من السعر نفسه.
// باكدج قديم خصمه صفر؟ بيظهر زي الأول بالظبط: سعر المنتج مشطوب ومفيش سطر توفير.
export default function BundleInside({
  items,
  lang,
  parts,
  price,
}: {
  items: BundlePart[];
  lang: Lang;
  parts: number;
  price: number;
}) {
  const ar = lang === "ar";
  // أرقام سطور الباندل بتتكتب بالقروش لو مش رقم صحيح (٦٥٧٫٠٣ مش ٦٥٧)،
  // عشان التوفير والنت بتوع السطور يجمعوا للباندل بالظبط.
  const exact = (n: number) => {
    const v = Math.round(n * 100) / 100;
    const loc = lang === "ar" ? "ar-EG" : "en-US";
    const str = Number.isInteger(v)
      ? v.toLocaleString(loc)
      : v.toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return lang === "ar" ? `${str} ج.م` : `LE ${str}`;
  };

  const lineOf = (it: BundlePart) => Number(it.price ?? 0) * Number(it.qty);
  const discOf = (it: BundlePart) => Math.min(Math.max(Number(it.discount ?? 0) || 0, 0), lineOf(it));

  return (
    <>
      <ul className="divide-y rounded-2xl border">
        {items.map((it) => {
          const line = lineOf(it);
          const disc = discOf(it);
          const net = Math.max(0, line - disc);
          return (
            <li key={it.product_id} className="flex items-center gap-3 p-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border bg-white">
                {it.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.image_url} alt="" loading="lazy" className="h-full w-full object-contain" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-lg font-black text-neutral-300">
                    {it.name.slice(0, 1)}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">
                  <Link href={`/${lang}/search?q=${encodeURIComponent(it.name)}`} className="hover:text-brand-600 hover:underline">
                    {it.name}
                  </Link>
                </p>
                <p className="text-xs text-neutral-500">
                  {ar ? "الكمية" : "Qty"}: {it.qty}
                </p>
                {disc > 0 && (
                  <p className="text-[11px] font-bold text-emerald-600">
                    {ar ? `وفّرت ${exact(disc)}` : `You save ${exact(disc)}`}
                  </p>
                )}
              </div>
              {line > 0 && (
                <div className="shrink-0 text-end">
                  {disc > 0 && (
                    <div className="text-xs text-neutral-400 line-through">{exact(line)}</div>
                  )}
                  <div className={`text-sm font-bold ${disc > 0 ? "text-brand-700" : "text-neutral-400 line-through"}`}>
                    {exact(net)}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-neutral-500">
        {ar ? "سعر المنتجات دي لوحدها " : "These products on their own cost "}
        <b>{exact(parts)}</b>
        {ar ? `، والباندل ب ${exact(price)}.` : `, the bundle is ${exact(price)}.`}
      </p>
    </>
  );
}
