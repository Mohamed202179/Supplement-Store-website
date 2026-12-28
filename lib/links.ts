// لينكات الهيدر والفوتر: صف واحد لكل لينك في جدول web_links، والموقع بيرسمها بالترتيب.
// الهدف ممكن يكون كل المنتجات، الأقسام كلها، قسم واحد، صفحة من صفحات الموقع، أو لينك خارجي.
import { t } from "./format";
import { tr, type TextOverrides } from "./i18n";
import type { Category, Lang, L10n } from "./types";

export type LinkTargetType = "all" | "categories" | "category" | "page" | "url";
export type LinkKind = "header" | "footer";
export type LinkGroup = "main" | "shop" | "pages";

export interface SiteLink {
  id: string;
  kind: LinkKind;
  grp: LinkGroup;
  label_ar: string;
  label_en: string;
  target_type: LinkTargetType;
  target: string;
  category_limit: number;
  sort: number;
  visible: boolean;
}

// الصفحات اللي ينفع يتحط لها لينك.
export const LINKABLE_PAGES: { slug: string; ar: string; en: string }[] = [
  { slug: "", ar: "الرئيسية", en: "Home" },
  { slug: "about", ar: "من نحن", en: "About us" },
  { slug: "faq", ar: "الأسئلة الشائعة", en: "FAQ" },
  { slug: "shipping", ar: "الشحن والتوصيل", en: "Shipping & delivery" },
  { slug: "returns", ar: "الاسترجاع والاستبدال", en: "Returns & exchange" },
  { slug: "terms", ar: "الشروط والأحكام", en: "Terms & conditions" },
  { slug: "contact", ar: "تواصل معنا", en: "Contact" },
  { slug: "privacy", ar: "سياسة الخصوصية", en: "Privacy policy" },
  { slug: "cart", ar: "السلة", en: "Cart" },
];

export const pageLabel = (slug: string): L10n => {
  const p = LINKABLE_PAGES.find((x) => x.slug === slug);
  return { ar: p?.ar ?? slug, en: p?.en ?? slug };
};

const DEFAULT_LIMIT = 5;

export type ResolvedLink = { key: string; href: string; label: string };

// هدف رابط مكتوب في الأدمن/المسودة: مسار داخلي أو http(s)/mailto/tel بس.
// أي سكيمة تانية (javascript: مثلًا) بتترفض ويرجع الرابط للرئيسية.
export function safeHref(raw: string): string {
  const href = String(raw ?? "").trim();
  if (href.includes("\\")) return "/";
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(href)) return href;
  return "/";
}

// بيحوّل صفوف اللينك لليستة جاهزة للرسم، وبيفتح صف «الأقسام» على أقسام المتجر الحقيقية.
export function resolveLinks(links: SiteLink[], lang: Lang, cats: Category[], texts?: TextOverrides): ResolvedLink[] {
  const out: ResolvedLink[] = [];
  for (const l of links) {
    const own = { ar: l.label_ar ?? "", en: l.label_en ?? "" };
    const label = (own[lang] || own[lang === "ar" ? "en" : "ar"] || "").trim();
    const key = l.id || `${l.kind}-${l.sort}`;
    if (l.target_type === "all") {
      out.push({ key, href: `/${lang}/collections/all`, label: label || tr("all", lang, texts) });
    } else if (l.target_type === "categories") {
      const limit = l.category_limit > 0 ? l.category_limit : DEFAULT_LIMIT;
      for (const c of cats.slice(0, limit)) out.push({ key: `${key}-${c.slug}`, href: `/${lang}/collections/${c.slug}`, label: t(c.name, lang) });
    } else if (l.target_type === "category") {
      if (!/^[a-z0-9-]{1,64}$/i.test(l.target)) continue;
      const c = cats.find((x) => x.slug === l.target);
      if (!c) continue; // قسم اتحذف: اللينك ما يفضلش معروض لصفحة ميتة
      out.push({ key, href: `/${lang}/collections/${l.target}`, label: label || t(c.name, lang) });
    } else if (l.target_type === "page") {
      if (!LINKABLE_PAGES.some((p) => p.slug === l.target)) continue;
      const href = l.target ? `/${lang}/${l.target}` : `/${lang}`;
      // تسمية الشحن المحفوظة القديمة («الشحن والاسترجاع») بتتعرض بعنوان
      // الصفحة الحالي («الشحن والتوصيل») — الاسترجاع له صفحة ولينك لوحده،
      // والتسمية المحفوظة نفسها ما بتتعدلش في قاعدة البيانات.
      const stale = l.target === "shipping" && (label === "الشحن والاسترجاع" || label === "Shipping & returns");
      out.push({ key, href, label: stale ? t(pageLabel(l.target), lang) : label || t(pageLabel(l.target), lang) });
    } else if (l.target_type === "url") {
      const href = safeHref(l.target);
      out.push({ key, href, label: label || href });
    }
  }
  return out;
}

const L = (kind: LinkKind, grp: LinkGroup, target_type: LinkTargetType, target: string, label_ar: string, label_en: string, category_limit = 0): Omit<SiteLink, "id" | "sort" | "visible"> => ({
  kind, grp, target_type, target, label_ar, label_en, category_limit,
});

// نفس لينكات الموقع الحالية بالظبط، عشان أول ما الشاشة تفتح يلاقي اللي شايفه قدامه.
export const DEFAULT_LINKS: Omit<SiteLink, "id" | "sort" | "visible">[] = [
  L("header", "main", "all", "", "", ""),
  L("header", "main", "categories", "", "", "", 5),
  L("header", "main", "page", "about", "من نحن", "About us"),
  L("header", "main", "page", "contact", "تواصل معنا", "Contact"),
  L("header", "main", "page", "faq", "الأسئلة الشائعة", "FAQ"),
  L("footer", "shop", "all", "", "", ""),
  L("footer", "shop", "categories", "", "", "", 6),
  L("footer", "pages", "page", "about", "من نحن", "About us"),
  L("footer", "pages", "page", "faq", "الأسئلة الشائعة", "FAQ"),
  L("footer", "pages", "page", "shipping", "الشحن والتوصيل", "Shipping & delivery"),
  L("footer", "pages", "page", "returns", "الاسترجاع والاستبدال", "Returns & exchange"),
  L("footer", "pages", "page", "terms", "الشروط والأحكام", "Terms & conditions"),
  L("footer", "pages", "page", "privacy", "سياسة الخصوصية", "Privacy policy"),
  L("footer", "pages", "page", "contact", "تواصل معنا", "Contact"),
];

export function defaultLinks(kind: LinkKind): SiteLink[] {
  return DEFAULT_LINKS.filter((l) => l.kind === kind).map((l, i) => ({
    ...l, id: `default-${kind}-${i}`, sort: i * 10, visible: true,
  }));
}
