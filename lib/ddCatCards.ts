// كروت «تسوّق حسب القسم» في الرئيسية: المالك بيضيف كروت ويغيّر ترتيبها من الأدمن،
// وبنحفظ القايمة كـ JSON في إعدادات الموقع (مفتاح ui_ مسموح في web_admin_settings_save).
export const DD_CAT_CARDS_KEY = "ui_dd_cat_cards_json";

export type DdCatCard = {
  slug: string;      // مفتاح ثابت للكارت (بيستخدم كمان لصورة القسم لو مفيش صورة خاصة)
  name_ar: string;
  name_en: string;
  target: string;    // slug قسم موجود، أو مسار يبدأ بـ / (زي /collections/all)
  img: string;       // لينك صورة، فاضي = صورة القسم من storefront_category_images
  // أسماء منتجات مختارة يدويًا لصور الكارت (لغاية ٣). فاضية = الأكثر مبيعًا تلقائيًا.
  picks: string[];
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
      const picks = Array.isArray(o.picks)
        ? (o.picks as unknown[]).map((x) => str(x)).filter(Boolean).slice(0, 3)
        : [];
      out.push({ slug: slug || `card-${out.length + 1}`, name_ar, name_en, target, img: str(o.img), picks });
    }
    return out;
  } catch {
    return [];
  }
}

export function serializeDdCatCards(cards: DdCatCard[]): string {
  return JSON.stringify(cards.map((c) => ({
    slug: c.slug, name_ar: c.name_ar, name_en: c.name_en, target: c.target, img: c.img,
    picks: c.picks ?? [],
  })));
}

// مسار الكارت: قسم حقيقي ← /collections/<slug>، أو مسار جاهز يبدأ بـ /
export function ddCatHref(lang: string, target: string): string {
  return target.startsWith("/") ? `/${lang}${target}` : `/${lang}/collections/${target}`;
}

// كارت «Bundles offers» الافتراضي في أول كروت الأقسام (طلب المالك): بيوصل لصفحة
// الباكدجات، وبيظهر أول واحد لحد ما المالك يحفظ ترتيبه من الأدمن.
export const BUNDLES_CARD: DdCatCard = {
  slug: "bundles-offers",
  name_ar: "Bundles offers",
  name_en: "Bundles offers",
  target: "/bundles",
  img: "/dd-cards/bundles-offers.png",
  picks: [],
};

// كارت «New arrivals» تاني كارت (طلب المالك): بيوصل لأحدث المنتجات.
export const NEW_ARRIVALS_CARD: DdCatCard = {
  slug: "new-arrivals",
  name_ar: "New arrivals",
  name_en: "New arrivals",
  target: "/collections/all?sort=created-descending",
  img: "/dd-cards/new-arrivals.png",
  picks: [],
};

export function seedCatCards(cats: { slug: string; name: string }[]): DdCatCard[] {
  return [
    { ...BUNDLES_CARD },
    { ...NEW_ARRIVALS_CARD },
    ...cats.map((c) => ({ slug: c.slug, name_ar: c.name, name_en: "", target: c.slug, img: "", picks: [] })),
  ];
}
