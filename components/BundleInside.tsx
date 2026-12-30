import Link from "next/link";
import type { Lang } from "@/lib/types";
import { bundleLineStruck, bundlePartMeta, type BundlePart } from "@/lib/pricing";
import { moneyExact, num } from "@/lib/format";
import VariantImg from "./VariantImg";

// «اللي جوه الباندل» على صفحة الباكدج.
// كل منتج بيوري سعره الأصلي (compareAt) مشطوب وجنبه سعره جوه الباكدج،
// وسطر «وفّرت» = المشطوب ناقص الصافي، نفس رقم كارت الباكدج بالظبط،
// فمجموع سطور التوفير بيساوي التوفير اللي فوق.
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
  // نفس تنسيق أرقام كارت الباكدج (moneyExact) عشان الكارت والصفحة ما يختلفوش.
  const exact = (n: number) => moneyExact(n, lang);

  const lineOf = (it: BundlePart) => Number(it.price ?? 0) * Number(it.qty);
  const discOf = (it: BundlePart) => Math.min(Math.max(Number(it.discount ?? 0) || 0, 0), lineOf(it));

  return (
    <>
      <ul className="divide-y rounded-2xl border">
        {items.map((it, idx) => {
          const line = lineOf(it);
          const disc = discOf(it);
          const net = Math.max(0, line - disc);
          // نفس كارت الباكدج: المشطوب هو سعر المنتج الأصلي لو أعلى.
          const struck = bundleLineStruck(it);
          // التوفير في السطر = المشطوب ناقص الصافي، مش خصم المنتج المخزّن.
          const saved = Math.max(0, struck - net);
          return (
            <li key={`${it.product_id}-${idx}`} className="flex items-center gap-3 p-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border bg-white">
                {it.image_url ? (
                  <VariantImg src={it.image_url} size="card" sizes="128px" alt={it.name} className="h-full w-full object-contain" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-lg font-black text-neutral-300">
                    {it.name.slice(0, 1)}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold" title={it.name}>
                  {/* صفحة المنتج مباشرة لو slug معروف، والبحث احتياط بس. */}
                  <Link prefetch={false} href={it.slug ? `/${lang}/products/${it.slug}/` : `/${lang}/search/?q=${encodeURIComponent(it.name)}`} className="hover:text-brand-600 hover:underline">
                    {it.name}
                  </Link>
                </p>
                <p className="text-xs text-neutral-500">
                  {bundlePartMeta(it, lang) && <><bdi>{bundlePartMeta(it, lang)}</bdi>{" · "}</>}
                  {ar ? "الكمية" : "Qty"}: {num(Number(it.qty), lang)}
                </p>
                {saved > 0 && (
                  <p className="text-[11px] font-bold text-emerald-700">
                    {ar ? `وفّرت ${exact(saved)}` : `You save ${exact(saved)}`}
                  </p>
                )}
              </div>
              {line > 0 && (
                <div className="shrink-0 text-end">
                  {struck > net && (
                    <div className="text-xs text-neutral-500 line-through">{exact(struck)}</div>
                  )}
                  <div className={`text-sm font-bold ${struck > net ? "text-brand-700" : "text-neutral-500 line-through"}`}>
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
