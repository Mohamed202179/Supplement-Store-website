import { notFound } from "next/navigation";
import SitePage, { sitePageMetadata, parseBody } from "@/components/SitePage";
import { isLang } from "@/lib/i18n";
import { getSiteContent, getSitePage } from "@/lib/site";
import { fillShippingNumbers, fixFreeShippingWording } from "@/lib/shipping";
import { fixPaymentWording } from "@/lib/paymentWording";
import { fixExpiryClaimWording } from "@/lib/claimWording";
import { arDigitsText } from "@/lib/format";

// كل سؤال سطر بيبدأ بـ ## والإجابة اللي بعده، والمفتاح في لوحة التحكم.
export default async function Faq({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  // FAQPage من نفس أسئلة/إجابات الصفحة المعروضة حرفيًا — صفر محتوى جديد.
  const [page, site] = await Promise.all([getSitePage("faq"), getSiteContent()]);
  const body = arDigitsText(fixFreeShippingWording(fixExpiryClaimWording(fixPaymentWording(fillShippingNumbers(page?.body[lang] ?? "", site, lang), lang), lang), lang), lang);
  const blocks = parseBody(body);
  const qa: { q: string; a: string[] }[] = [];
  for (const b of blocks) {
    if (b.kind === "h") qa.push({ q: b.text ?? "", a: [] });
    else if (qa.length) qa[qa.length - 1].a.push(b.kind === "ul" ? (b.items ?? []).join(" ") : (b.text ?? ""));
  }
  const mainEntity = qa
    .map((x) => ({ q: x.q.trim(), a: x.a.join(" ").trim() }))
    .filter((x) => x.q && x.a)
    .map((x) => ({
      "@type": "Question",
      name: x.q,
      acceptedAnswer: { "@type": "Answer", text: x.a },
    }));
  return (
    <>
      {mainEntity.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity }).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <SitePage lang={lang} slug="faq" accordion />
    </>
  );
}

export async function generateMetadata({ params }: { params: { lang: string } }) {
  return sitePageMetadata(isLang(params.lang) ? params.lang : "ar", "faq");
}
