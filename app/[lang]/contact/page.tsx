import { notFound } from "next/navigation";
import { MessageCircle, Mail, Phone, Clock } from "lucide-react";
import SitePage, { sitePageMetadata } from "@/components/SitePage";
import ContactForm from "@/components/ContactForm";
import { getSiteContent } from "@/lib/site";
import { waLink } from "@/lib/whatsapp";
import { telLink } from "@/lib/phone";
import { isLang } from "@/lib/i18n";
import { arDigits, t } from "@/lib/format";
import { SITE_URL } from "@/lib/seo";

// صفحة التواصل: النص من لوحة التحكم، وبيانات الاتصال من إعدادات المتجر،
// والنموذج بيفتح واتساب برقم المتجر والرسالة جاهزة (قرار 2026-12-28).
export default async function Contact({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  const site = await getSiteContent();
  const rows = ([
    [MessageCircle, "WhatsApp", waLink(site.whatsapp), true],
    [Phone, site.phone, telLink(site.phone)],
    [Mail, site.email, site.email.trim() ? `mailto:${site.email.trim()}` : ""],
    [Clock, arDigits(t(site.hours, lang), lang), ""],
  ] as const).filter(([, label, href]) => Boolean(String(label).trim()) && (href || label !== "WhatsApp"));
  // LocalBusiness من بيانات التواصل المعروضة أصلًا في الصفحة بس.
  const localBusiness: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    ...(SITE_URL ? { "@id": `${SITE_URL}/#localbusiness`, parentOrganization: { "@id": `${SITE_URL}/#organization` } } : {}),
    name: t(site.storeName, lang),
    ...(SITE_URL ? { url: `${SITE_URL}/${lang}/contact/` } : {}),
    ...(site.phone.trim() ? { telephone: site.phone.trim() } : {}),
    ...(site.email.trim() ? { email: site.email.trim() } : {}),
    // عنوان شارع هو اسم الدولة نفسه («مصر»/«Egypt») مش عنوان: بيتحذف
    // ويفضل addressCountry لحد ما يبقى فيه عنوان حقيقي في الإعدادات.
    ...(t(site.address, lang).trim() && !/^(مصر|egypt)$/i.test(t(site.address, lang).trim())
      ? { address: { "@type": "PostalAddress", streetAddress: t(site.address, lang).trim(), addressCountry: "EG" } }
      : { address: { "@type": "PostalAddress", addressCountry: "EG" } }),
  };
  return (
    <SitePage lang={lang} slug="contact">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusiness).replace(/</g, "\\u003c") }} />
      <div className="mt-8 grid gap-10 md:grid-cols-2">
        <ul className="space-y-4">{rows.map(([I, label, href, wa], i) => <li key={i} className="flex items-center gap-3 rounded-xl border p-4"><I className={wa ? "dd-wa-ico" : "text-brand-600"} />{href ? <a href={href} dir="ltr" className={`font-bold hover:underline${wa ? " dd-wa-link" : ""}`}>{label}</a> : <span className="font-bold">{label}</span>}</li>)}</ul>
        <ContactForm lang={lang} whatsapp={site.whatsapp} email={site.email} />
      </div>
    </SitePage>
  );
}

export async function generateMetadata({ params }: { params: { lang: string } }) {
  return sitePageMetadata(isLang(params.lang) ? params.lang : "ar", "contact");
}
