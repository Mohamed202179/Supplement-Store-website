// كروت «تسوّق حسب القسم» في الرئيسية: المالك بيضيف كروت ويغيّر ترتيبها من الأدمن،
// وبنحفظ القايمة كـ JSON في إعدادات الموقع (مفتاح ui_ مسموح في web_admin_settings_save).
export const DD_CAT_CARDS_KEY = "ui_dd_cat_cards_json";

export type DdCatCard = {
  slug: string;      // مفتاح ثابت للكارت (بيستخدم كمان لصورة القسم لو مفيش صورة خاصة)
  name_ar: string;
  name_en: string;
  target: string;    // slug قسم موجود، أو مسار يبدأ بـ / (زي /collections/all)
  img: string;       // لينك صورة، فاضي = صورة القسم من storefront_category_images
};

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export function parseDdCatCards(raw?: string | null): DdCatCard[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const out: DdCatCard[] = [];
    for (const it of data) {
      if (!it || typeof it !== "object") continue;
      const o = it as Record<string, unknown>;
      const target = str(o.target);
      const slug = str(o.slug) || target.replace(/[^a-z0-9-]+/gi, "-").replace(/^-+|-+$/g, "");
      const name_ar = str(o.name_ar);
      const name_en = str(o.name_en);
      if (!target || !(name_ar || name_en)) continue;
      out.push({ slug: slug || `card-${out.length + 1}`, name_ar, name_en, target, img: str(o.img) });
    }
    return out;
  } catch {
    return [];
  }
}

export function serializeDdCatCards(cards: DdCatCard[]): string {
  return JSON.stringify(cards.map((c) => ({
    slug: c.slug, name_ar: c.name_ar, name_en: c.name_en, target: c.target, img: c.img,
  })));
}

// مسار الكارت: قسم حقيقي ← /collections/<slug>، أو مسار جاهز يبدأ بـ /
export function ddCatHref(lang: string, target: string): string {
  return target.startsWith("/") ? `/${lang}${target}` : `/${lang}/collections/${target}`;
}
