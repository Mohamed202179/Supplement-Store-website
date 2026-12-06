// Renders one of the owner-editable text pages (about / returns / terms).
// The copy comes from daily_dose.web_pages through the storefront_pages view;
// a blank line in the text starts a new paragraph.
import PageHero from "./PageHero";
import { brand } from "@/lib/brand";
import { t } from "@/lib/format";
import { getSitePage, type PageSlug } from "@/lib/site";
import type { Lang } from "@/lib/types";

export const PAGE_LABEL: Record<PageSlug, { ar: string; en: string }> = {
  about: { ar: "من نحن", en: "About us" },
  returns: { ar: "الاسترجاع والاستبدال", en: "Returns & exchange" },
  terms: { ar: "الشروط والأحكام", en: "Terms & conditions" },
};

export default async function SitePage({ lang, slug, children }: { lang: Lang; slug: PageSlug; children?: React.ReactNode }) {
  const page = await getSitePage(slug);
  const title = page?.title[lang]?.trim() || PAGE_LABEL[slug][lang];
  const paragraphs = (page?.body[lang] ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return (
    <>
      <PageHero title={title} sub={t(brand.tagline, lang)} />
      <div className="container-x py-12">
        <div className="max-w-3xl space-y-4 leading-8 text-neutral-700">
          {paragraphs.length > 0
            ? paragraphs.map((p, i) => <p key={i}>{p}</p>)
            : <p className="text-neutral-400">{lang === "ar" ? "الصفحة دي لسه فاضية." : "This page is empty."}</p>}
        </div>
        {children}
      </div>
    </>
  );
}
