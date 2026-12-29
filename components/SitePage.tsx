// Renders one of the owner-editable text pages (about / returns / terms / shipping / faq / contact).
// The copy comes from the brand's web_pages through the storefront_pages view; a blank line starts a
// new paragraph, a line starting with "## " is a heading, and lines starting with "- " become a list.
import PageHero from "./PageHero";
import { getSiteContent, getSitePage, type PageSlug } from "@/lib/site";
import { fixPaymentWording } from "@/lib/paymentWording";
import { fixExpiryClaimWording } from "@/lib/claimWording";
import { arDigitsText, t } from "@/lib/format";
import { fillShippingNumbers, fixFreeShippingWording } from "@/lib/shipping";
import type { Lang, L10n } from "@/lib/types";
import type { Metadata } from "next";
import { clip, shareMeta } from "@/lib/seo";

export const PAGE_LABEL: Record<PageSlug, L10n> = {
  about: { ar: "من نحن", en: "About us" },
  returns: { ar: "الاسترجاع والاستبدال", en: "Returns & exchange" },
  terms: { ar: "الشروط والأحكام", en: "Terms & conditions" },
  shipping: { ar: "الشحن والتوصيل", en: "Shipping & delivery" },
  faq: { ar: "الأسئلة الشائعة", en: "FAQ" },
  contact: { ar: "تواصل معنا", en: "Contact" },
  privacy: { ar: "سياسة الخصوصية", en: "Privacy policy" },
};

export type Block = { kind: "h" | "p" | "ul"; text?: string; items?: string[] };

export function parseBody(body: string): Block[] {
  let chunks = (body ?? "").split(/\n{2,}/).map((c) => c.trim()).filter(Boolean);
  // جسم الصفحة كله ملصوق مرتين حرفيًا في الأدمن (تواصل إنجليزي، فحص
  // 2026-12-28): بنعرض نسخة واحدة. الشرط صارم — النصفين متطابقين
  // بالحرف — فتكرار مقصود جزئي (أسئلة/سياسات) ما بيتلمسش، والمحفوظ
  // في الأدمن زي ما هو لحد ما يتنضف من مصدره.
  if (chunks.length >= 2 && chunks.length % 2 === 0) {
    const half = chunks.length / 2;
    if (chunks.slice(0, half).join("\n\n") === chunks.slice(half).join("\n\n")) chunks = chunks.slice(0, half);
  }
  return chunks.map((chunk) => {
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length > 0 && lines.every((l) => /^[-•*]\s+/.test(l))) {
      return { kind: "ul" as const, items: lines.map((l) => l.replace(/^[-•*]\s+/, "")) };
    }
    if (lines.length === 1 && lines[0].startsWith("## ")) return { kind: "h" as const, text: lines[0].slice(3).trim() };
    return { kind: "p" as const, text: lines.join(" ") };
  });
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        if (b.kind === "h") return <h2 key={i} className="mt-8 mb-2 text-xl font-black text-neutral-900">{b.text}</h2>;
        if (b.kind === "ul") return <ul key={i} className="list-disc space-y-1 ps-6">{b.items!.map((it, j) => <li key={j}>{it}</li>)}</ul>;
        return <p key={i}>{b.text}</p>;
      })}
    </>
  );
}

// نفس الكلام بس كل سؤال في صندوق بيتفتح (زي صفحة الأسئلة الشائعة).
function Accordion({ blocks }: { blocks: Block[] }) {
  const items: { q: string; a: Block[] }[] = [];
  for (const b of blocks) {
    if (b.kind === "h") items.push({ q: b.text ?? "", a: [] });
    else if (items.length > 0) items[items.length - 1].a.push(b);
    else items.push({ q: "", a: [b] });
  }
  return (
    <div className="space-y-3">
      {items.map((it, i) => it.q ? (
        <details key={i} className="group rounded-xl border p-4 open:border-brand-600">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-bold [&::-webkit-details-marker]:hidden"><h2 className="text-base font-bold">{it.q}</h2><span aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180">▾</span></summary>
          <div className="mt-2 space-y-2 text-sm text-neutral-600"><Blocks blocks={it.a} /></div>
        </details>
      ) : <div key={i} className="space-y-2"><Blocks blocks={it.a} /></div>)}
    </div>
  );
}

export default async function SitePage({
  lang, slug, accordion, children,
}: {
  lang: Lang; slug: PageSlug; accordion?: boolean; children?: React.ReactNode;
}) {
  // من غير قراءة كوكيز: كوكي المعاينة scoped على /preview ومش بيتبعت
  // لصفحة عادية، وقراءته هنا كانت بتجبر رندر ديناميكي no-store كل زيارة
  // (continue21). الصفحات الثابتة بترجع ISR زي الرئيسية.
  const [page, site] = await Promise.all([getSitePage(slug), getSiteContent()]);
  const title = page?.title[lang]?.trim() || PAGE_LABEL[slug][lang];
  // نفس فكرة الشريط المتحرك: {free} و{flat} بيتحولوا لأرقام إعدادات المتجر قبل الرسم.
  // ترجمة ناقصة بلغة والمحتوى موجود بالتانية: نعرض المتاح مع تنبيه
  // بدل «الصفحة دي لسه فاضية» والمعلومة موجودة أصلًا (continue20).
  const other: Lang = lang === "ar" ? "en" : "ar";
  const rawBody = page?.body[lang]?.trim() ? page.body[lang] : (page?.body[other] ?? "");
  const fellBack = !page?.body[lang]?.trim() && !!page?.body[other]?.trim();
  const blocks = parseBody(arDigitsText(fixFreeShippingWording(fixExpiryClaimWording(fixPaymentWording(fillShippingNumbers(rawBody, site, lang), lang), lang), lang), lang));
  return (
    <>
      <PageHero title={title} sub={t(site.tagline, lang)} />
      <div className="container-x pb-12 pt-6">
        <div className="max-w-3xl space-y-4 leading-8 text-neutral-700">
          {fellBack && blocks.length > 0 ? <p className="text-sm text-neutral-500">{lang === "ar" ? "المحتوى ده متاح بالإنجليزية حاليًا." : "This content is currently available in Arabic."}</p> : null}
          {blocks.length === 0
            ? <p className="text-neutral-500">{lang === "ar" ? "الصفحة دي لسه فاضية." : "This page is empty."}</p>
            : accordion ? <Accordion blocks={blocks} /> : <Blocks blocks={blocks} />}
        </div>
        {children}
      </div>
    </>
  );
}

export async function sitePageMetadata(lang: Lang, slug: PageSlug): Promise<Metadata> {
  const [page, site] = await Promise.all([getSitePage(slug), getSiteContent()]);
  const title = page?.title[lang]?.trim() || PAGE_LABEL[slug][lang];
  // الميتا من نفس نص الجسم بعد نفس التحويلات (أرقام الشحن والصياغات
  // والأرقام العربية)، بدل حذف {free}/{flat} وترك جملة بلا أرقام.
  const body = arDigitsText(fixFreeShippingWording(fixExpiryClaimWording(fixPaymentWording(fillShippingNumbers(page?.body[lang] ?? "", site, lang), lang), lang), lang), lang);
  const first = parseBody(body).find((b) => b.kind === "p")?.text ?? "";
  // وصف FAQ خاص بالصفحة بدل أول إجابة، وog:site_name من إعدادات المتجر.
  const desc = slug === "faq"
    ? (lang === "ar"
      ? `إجابات الأسئلة الشائعة عن الطلب والشحن والدفع والاسترجاع في ${t(site.storeName, lang)}.`
      : `Answers to common questions about ordering, shipping, payment and returns at ${t(site.storeName, lang)}.`)
    : clip(first.trim() || t(site.tagline, lang));
  return shareMeta(lang, `${title} | ${t(site.storeName, lang)}`, desc, slug, undefined, "website", t(site.storeName, lang));
}
