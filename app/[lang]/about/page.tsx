import { notFound } from "next/navigation";
import SitePage, { sitePageMetadata } from "@/components/SitePage";
import { isLang } from "@/lib/i18n";

export default function About({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang; const ar = lang === "ar";
  const vals = ar
    ? [["أصالة مضمونة", "كل منتج من موزع معتمد وبتاريخ صلاحية واضح."], ["أسعار واضحة", "من غير مفاجآت. السعر اللي بتشوفه هو اللي بتدفعه."], ["نصيحة من ناس بتتمرن", "فريقنا بيرشحلك على حسب هدفك مش على حسب الأغلى."]]
    : [["Guaranteed authentic", "Every product comes from an authorized distributor with clear expiry dates."], ["Clear pricing", "No surprises. The price you see is the price you pay."], ["Advice from lifters", "Our team recommends by your goal, not by price tag."]];
  return (
    <SitePage lang={lang} slug="about">
      <div className="mt-10 grid gap-3 md:grid-cols-3">
        {vals.map(([h, d]) => <div key={h} className="rounded-xl border p-5"><h3 className="font-black text-brand-700">{h}</h3><p className="mt-1 text-sm text-neutral-600">{d}</p></div>)}
      </div>
    </SitePage>
  );
}

export async function generateMetadata({ params }: { params: { lang: string } }) {
  return sitePageMetadata(isLang(params.lang) ? params.lang : "ar", "about");
}
