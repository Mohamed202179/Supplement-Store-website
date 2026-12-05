import { notFound } from "next/navigation";
import PageHero from "@/components/PageHero";
import { isLang, tr } from "@/lib/i18n";
import { money } from "@/lib/format";
import { FREE_SHIPPING_FROM, SHIPPING_FLAT } from "@/components/CartProvider";

export default function Shipping({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang; const ar = lang === "ar";
  return (
    <>
      <PageHero title={tr("shipping", lang)} />
      <div className="container-x max-w-3xl space-y-6 py-12 text-neutral-700">
        <section><h2 className="mb-2 text-xl font-black text-neutral-900">{ar ? "الشحن" : "Shipping"}</h2>
          <p>{ar ? `رسوم الشحن ${money(SHIPPING_FLAT, lang)}، ومجاني للطلبات فوق ${money(FREE_SHIPPING_FROM, lang)}.` : `Shipping is ${money(SHIPPING_FLAT, lang)}, free over ${money(FREE_SHIPPING_FROM, lang)}.`}</p></section>
        <section><h2 className="mb-2 text-xl font-black text-neutral-900">{ar ? "الاسترجاع" : "Returns"}</h2>
          <p>{ar ? "استرجاع خلال 14 يوم للمنتجات المقفولة وبحالتها الأصلية." : "14-day returns for sealed products in original condition."}</p></section>
        <p className="text-sm text-neutral-500">{ar ? "الأرقام والسياسات هنا مؤقتة وتتعدل حسب سياسة كل براند." : "Numbers and policies here are placeholders to be set per brand."}</p>
      </div>
    </>
  );
}
