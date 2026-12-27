// كولاچ صور المنتجات اللي جوه الباكدج.
// الباكدج اللي المالك مرفعلوش صورة بيبان بصور المنتجات اللي جواه في الكارت
// وفي صفحة الباكدج — نفس الشكل في المكانين عشان ما يبقاش صفحة فاضية بحرف.
import type { BundlePart } from "@/lib/pricing";

export default function BundleArt({
  items,
  size = "card",
}: {
  items: BundlePart[];
  size?: "card" | "hero" | "cart";
}) {
  const packs = items.slice(0, 3);
  const cls = size === "hero" ? " dd-bc-packs--hero" : size === "cart" ? " dd-bc-packs--cart" : "";
  return (
    <span className={`dd-bc-packs${cls}`}>
      {packs.map((it) => (
        <span key={it.product_id} className="dd-bc-pack">
          {it.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={it.image_url} alt="" loading="lazy" decoding="async" className="dd-bc-packimg" />
          ) : (
            <span className="dd-bc-packph">{it.name.slice(0, 1)}</span>
          )}
        </span>
      ))}
    </span>
  );
}
