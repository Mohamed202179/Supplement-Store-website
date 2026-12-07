// الزرار التاني في الهيرو: اسمه وهدفه بيتعدّلوا من لوحة التحكم (شاشة الصفحة الرئيسية).
// الهدف بيختار من أقسام المتجر الحقيقية أو صفحات الموقع، مش لينك مكتوب بإيد،
// ولو الهدف المحفوظ بقى مش موجود الموقع بيرجع للقسم الافتراضي اللي في ملف البراند
// (defaultHeroCategory) بدل ما يطلع 404.
import { brand } from "./brand";
import { LINKABLE_PAGES, pageLabel } from "./links";
import { tr, type TextOverrides } from "./i18n";
import { t } from "./format";
import type { Category, Lang, L10n } from "./types";

export type HeroCtaTargetType = "category" | "page" | "all";

export interface HeroCta {
  label: L10n;
  targetType: HeroCtaTargetType;
  target: string;
}

// القسم الافتراضي بييجي من ملف البراند. البراند اللي ما عندوش قسم افتراضي بيرجع
// لأول قسم في متجره، فمفيش هدف بيودّي على قسم مش موجود.
export const ACCESSORIES_CATEGORY = brand.defaultHeroCategory ?? "";

export const DEFAULT_HERO_CTA: HeroCta = { label: { ar: "", en: "" }, targetType: "category", target: ACCESSORIES_CATEGORY };

const TYPES: HeroCtaTargetType[] = ["category", "page", "all"];

export function parseHeroCta(m: Record<string, string>): HeroCta {
  const raw = (m.hero_cta2_target_type ?? "").trim() as HeroCtaTargetType;
  return {
    label: { ar: (m.hero_cta2_label_ar ?? "").trim(), en: (m.hero_cta2_label_en ?? "").trim() },
    targetType: TYPES.includes(raw) ? raw : DEFAULT_HERO_CTA.targetType,
    target: (m.hero_cta2_target ?? "").trim() || DEFAULT_HERO_CTA.target,
  };
}

// بيحوّل الإعداد لهدفه النهائي. مفيش أي مسار هنا بيطلع صفحة مش موجودة:
// القسم لازم يكون من أقسام المتجر، والصفحة لازم تكون من صفحات الموقع.
export function resolveHeroCta(
  cta: HeroCta, lang: Lang, cats: Category[], texts?: TextOverrides,
): { href: string; label: string } {
  const pick = (l: L10n, fallback: string) => (l[lang] || "").trim() || fallback;

  if (cta.targetType === "page") {
    const page = LINKABLE_PAGES.find((p) => p.slug === cta.target);
    if (page) return { href: page.slug ? `/${lang}/${page.slug}` : `/${lang}`, label: pick(cta.label, t(pageLabel(page.slug), lang)) };
  }

  if (cta.targetType === "category") {
    const cat =
      cats.find((c) => c.slug === cta.target) ??
      cats.find((c) => c.slug === ACCESSORIES_CATEGORY) ??
      cats.find((c) => /accessor/i.test(c.name.en)) ??
      cats[0];
    if (cat) return { href: `/${lang}/collections/${cat.slug}`, label: pick(cta.label, t(cat.name, lang)) };
  }

  return { href: `/${lang}/collections/all`, label: pick(cta.label, tr("all", lang, texts)) };
}
