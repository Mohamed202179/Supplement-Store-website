// كولاچ صور المنتجات اللي جوه الباكدج.
// الباكدج اللي المالك مرفعلوش صورة بيبان بصور المنتجات اللي جواه في الكارت
// وفي صفحة الباكدج — نفس الشكل في المكانين عشان ما يبقاش صفحة فاضية بحرف.
import type { BundlePart } from "@/lib/pricing";
import VariantImg from "./VariantImg";

export default function BundleArt({
  items,
  size = "card",
  priority = false,
}: {
  items: BundlePart[];
  size?: "card" | "hero" | "cart";
  // أول كارت في صفحة الباكدجات بس: أول صورة بأولوية عالية (LCP).
  priority?: boolean;
}) {
  // كل منتجات الباكدج بتظهر، مش ٣ بس. لو الباكدج فيه أكتر من ٥ منتجات
  // بنعرض أول ٤ وبعدهم شارة +عدد الباقي، عشان الكارت مايتزحمش والصور تفضل مقروءة.
  const MAX = 5;
  const total = items.length;
  const shown = total > MAX ? items.slice(0, MAX - 1) : items;
  const more = total > MAX ? total - (MAX - 1) : 0;
  const count = Math.min(Math.max(total, 1), MAX);
  const cls = size === "hero" ? " dd-bc-packs--hero" : size === "cart" ? " dd-bc-packs--cart" : "";
  return (
    <span className={`dd-bc-packs${cls}`} data-count={count} data-more={more > 0 ? "1" : undefined}>
      {shown.map((it, idx) => (
        <span key={`${it.product_id}-${idx}`} className="dd-bc-pack">
          {it.image_url ? (
            // eager (مش lazy): كروت الكاروسيل اللي برّه الشاشة أفقيًا على
            // الموبايل صورها الـlazy ما بتتحمّلش، فالقلبة تلاقي فراغ
            // (إصلاح 8e0bd80 رجع بعد ما a9d5118 شاله). درج السلة بس lazy.
            // sizes على قد العبوة فعلًا عشان الموبايل يطلب w400 مش w600.
            <VariantImg src={it.image_url} size="card" sizes={size === "hero" ? "(min-width: 768px) 300px, 50vw" : size === "cart" ? "80px" : "160px"} alt={it.name} priority={priority && idx === 0} eager={size !== "cart"} className="dd-bc-packimg" />
          ) : (
            <span className="dd-bc-packph">{it.name.slice(0, 1)}</span>
          )}
        </span>
      ))}
      {more > 0 && (
        <span className="dd-bc-pack dd-bc-packmore">
          <span className="dd-bc-packmore-in">+{more}</span>
        </span>
      )}
    </span>
  );
}
