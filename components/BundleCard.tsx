"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { money, num } from "@/lib/format";
import type { Lang } from "@/lib/types";
import { bundleAvailable, bundleImages, bundlePartsValue, bundleSaving, type SiteBundle } from "@/lib/pricing";

// كارت الباكدج بتصميم القالب الجديد (dailydose-storefront):
// صورة المنتجات اللي جواه، شارة الخصم بالنسبة، اسم الباكدج، صف لكل منتج بسعره،
// والإجمالي جنب السعر القديم المشطوب، وزرار سلة دايرة على الشمال.
// الضغط على الصورة أو الاسم يفتح صفحة الباكدج، وزرار السلة بيضيفه من غير ما يفتح حاجة.
export default function BundleCard({ b, lang }: { b: SiteBundle; lang: Lang }) {
  const cart = useCart();
  const ar = lang === "ar";
  const name = ar ? (b.name_ar || b.name_en) : (b.name_en || b.name_ar);
  const price = Number(b.price);
  const parts = bundlePartsValue(b);
  const saving = bundleSaving(b);
  const pct = parts > 0 ? Math.round((saving / parts) * 100) : 0;
  const left = bundleAvailable(b);
  const out = left <= 0;
  const images = bundleImages(b);
  const packs = b.items.slice(0, 3);
  // وسم الهدف من الباكدج نفسه؛ لو المالك ماكتبهوش، السطر بيرجع لعدد المنتجات.
  const goal = String((ar ? (b.goal_ar || b.goal_en) : (b.goal_en || b.goal_ar)) || "").trim();
  const [added, setAdded] = useState(false);

  const href = `/${lang}/bundles/${b.id}`;

  function add() {
    if (out) return;
    cart.add(
      {
        variantId: `bundle:${b.id}`,
        bundleId: b.id,
        slug: "bundle",
        name,
        variant: b.items.map((i) => `${i.name} × ${i.qty}`).join(" + "),
        price,
        categoryId: "",
        brand: "",
        image: images[0] ?? "",
      },
      1,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  }

  return (
    <article className="dd-bc">
      <Link href={href} className="dd-bc-visual" aria-label={name}>
        {saving > 0 && pct > 0 && (
          <span className="dd-bc-badge">{ar ? `وفّر ${num(pct, lang)}٪` : `Save ${pct}%`}</span>
        )}
        <span className="dd-bc-packs">
          {packs.map((it) => (
            <span key={it.product_id} className="dd-bc-pack">
              {it.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={it.image_url} alt="" loading="lazy" className="dd-bc-packimg" />
              ) : (
                <span className="dd-bc-packph">{it.name.slice(0, 1)}</span>
              )}
            </span>
          ))}
        </span>
        {out && <span className="dd-bc-out">{ar ? "نفد المخزون" : "Sold out"}</span>}
      </Link>

      <div className="dd-bc-body">
        {/* القالب بيعرض هنا وسم الهدف، وكتالوجنا مفيهوش هدف للباكدج، فالسطر بياخد
            عدد المنتجات اللي جواه — رقم من البيانات نفسها، مش نص جديد. */}
        <small className="dd-bc-goal">
          {goal
            ? goal
            : ar
              ? `${num(b.items.length, lang)} ${b.items.length === 1 ? "منتج" : "منتجات"}`
              : `${b.items.length} ${b.items.length === 1 ? "product" : "products"}`}
        </small>
        <h3 className="dd-bc-title"><Link href={href}>{name}</Link></h3>
        <ul className="dd-bc-items">
          {b.items.map((it) => (
            <li key={it.product_id}>
              <span className="dd-bc-itemname">{it.name}</span>
              <span className="dd-bc-itemprice">{Number(it.price ?? 0) > 0 ? money(Number(it.price) * Number(it.qty), lang) : ""}</span>
            </li>
          ))}
        </ul>
        <div className="dd-bc-buy">
          <div className="dd-bc-price">
            <strong>{money(price, lang)}</strong>
            {parts > price && <del>{money(parts, lang)}</del>}
          </div>
          <button
            type="button"
            className="dd-bc-cart"
            onClick={add}
            disabled={out}
            aria-label={ar ? "ضيف الباكدج للسلة" : "Add bundle to cart"}
          >
            {added ? <Check size={21} /> : <ShoppingBag size={21} />}
          </button>
        </div>
      </div>
    </article>
  );
}
