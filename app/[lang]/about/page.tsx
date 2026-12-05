import { notFound } from "next/navigation";
import PageHero from "@/components/PageHero";
import { brand } from "@/lib/brand";
import { isLang, tr } from "@/lib/i18n";
import { t } from "@/lib/format";

export default function About({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang; const ar = lang === "ar";
  const vals = ar
    ? [["أصالة مضمونة", "كل منتج من موزع معتمد وبتاريخ صلاحية واضح."], ["أسعار واضحة", "من غير مفاجآت. السعر اللي بتشوفه هو اللي بتدفعه."], ["نصيحة من ناس بتتمرن", "فريقنا بيرشحلك على حسب هدفك مش على حسب الأغلى."]]
    : [["Guaranteed authentic", "Every product comes from an authorized distributor with clear expiry dates."], ["Clear pricing", "No surprises. The price you see is the price you pay."], ["Advice from lifters", "Our team recommends by your goal, not by price tag."]];
  return (
    <>
      <PageHero title={`${tr("about", lang)} ${t(brand.name, lang)}`} sub={t(brand.tagline, lang)} />
      <div className="container-x grid gap-10 py-12 md:grid-cols-2">
        <div className="space-y-4 text-neutral-700">
          <h2 className="h-section text-neutral-900">{ar ? "حكايتنا" : "Our story"}</h2>
          <p>{ar ? `${t(brand.name, lang)} بدأ كمتجر صغير لمحبي التمرين، والهدف كان بسيط: مكملات أصلية وسعر عادل وكلام صريح.` : `${t(brand.name, lang)} started as a small shop for training enthusiasts with a simple goal: authentic supplements, fair prices and honest advice.`}</p>
          <p>{ar ? "النص ده مؤقت، هيتم استبداله بحكاية البراند الحقيقية." : "This copy is a placeholder and will be replaced with the real brand story."}</p>
        </div>
        <div className="grid gap-3">{vals.map(([h, d]) => <div key={h} className="rounded-xl border p-5"><h3 className="font-black text-brand-700">{h}</h3><p className="mt-1 text-sm text-neutral-600">{d}</p></div>)}</div>
      </div>
    </>
  );
}
