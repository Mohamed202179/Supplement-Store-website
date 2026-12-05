import { notFound } from "next/navigation";
import PageHero from "@/components/PageHero";
import { isLang, tr } from "@/lib/i18n";

export default function Faq({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  const qa = lang === "ar" ? [
    ["هل المنتجات أصلية؟", "أيوه، كل المنتجات من موزعين معتمدين وبتحمل تاريخ صلاحية واضح."],
    ["مدة التوصيل؟", "من 1 إلى 3 أيام عمل داخل القاهرة والجيزة، ومن 3 إلى 5 للمحافظات."],
    ["هل في دفع عند الاستلام؟", "طرق الدفع لسه بتتحدد وهنعلنها قريب."],
    ["إزاي أرجّع منتج؟", "خلال 14 يوم لو المنتج مقفول وبحالته الأصلية."],
    ["إزاي أختار البروتين المناسب؟", "كلمنا على واتساب ونرشحلك حسب هدفك وميزانيتك."],
  ] : [
    ["Are the products authentic?", "Yes. Everything comes from authorized distributors with clear expiry dates."],
    ["How long is delivery?", "1 to 3 business days in Cairo and Giza, 3 to 5 for other governorates."],
    ["Is cash on delivery available?", "Payment methods are still being decided and will be announced soon."],
    ["How do I return an item?", "Within 14 days if sealed and in original condition."],
    ["How do I pick the right protein?", "Message us on WhatsApp and we will recommend based on your goal and budget."],
  ];
  return (
    <>
      <PageHero title={tr("faq", lang)} />
      <div className="stagger container-x max-w-3xl space-y-3 py-12">{qa.map(([q, a]) => <details key={q} className="group rounded-xl border p-4 open:border-brand-600"><summary className="cursor-pointer font-bold">{q}</summary><p className="mt-2 text-sm text-neutral-600">{a}</p></details>)}</div>
    </>
  );
}
