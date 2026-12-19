// أقسام الصفحة الرئيسية: الترتيب والظهور بيتحفظوا في مفتاح home_sections،
// والقيمة الافتراضية هنا هي نفس ترتيب الموقع الحالي بالظبط.
export type HomeSectionId = "hero" | "trust" | "categories" | "best" | "goals" | "bundles" | "brands" | "reviews" | "stats" | "new" | "cta" | "faq" | "whyus";

export const HOME_SECTIONS: { id: HomeSectionId; ar: string; en: string }[] = [
  { id: "hero", ar: "الهيرو (العنوان والصورة)", en: "Hero" },
  { id: "trust", ar: "الجمل الأربعة تحت الهيرو", en: "Trust strip" },
  { id: "categories", ar: "تسوّق حسب القسم", en: "Categories" },
  { id: "best", ar: "شريط الأكثر مبيعًا", en: "Best sellers rail" },
  { id: "goals", ar: "تسوّق حسب الهدف", en: "Goals" },
  { id: "bundles", ar: "الباكدجات", en: "Bundles" },
  { id: "brands", ar: "شريط الماركات", en: "Brands marquee" },
  { id: "reviews", ar: "آراء العملاء", en: "Customer reviews" },
  { id: "stats", ar: "الأرقام الثلاثة", en: "The three figures" },
  { id: "new", ar: "شريط وصل حديثًا", en: "New arrivals rail" },
  { id: "cta", ar: "بلوك «مش عارف تبدأ منين؟»", en: "WhatsApp CTA block" },
  { id: "faq", ar: "أسئلة بتتكرر", en: "FAQ preview" },
  { id: "whyus", ar: "لماذا نحن", en: "Why us" },
];

export type HomeSectionState = { id: HomeSectionId; visible: boolean };

export const DEFAULT_HOME_SECTIONS: HomeSectionState[] = HOME_SECTIONS.map((s) => ({ id: s.id, visible: true }));

const IDS = new Set<string>(HOME_SECTIONS.map((s) => s.id));

// أي قسم مش معروف أو ناقص من القيمة المحفوظة بيرجع للترتيب الافتراضي، فالصفحة عمرها ما تبقى ناقصة.
export function parseHomeSections(raw: string | undefined): HomeSectionState[] {
  const text = (raw ?? "").trim();
  if (!text) return DEFAULT_HOME_SECTIONS;
  try {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) return DEFAULT_HOME_SECTIONS;
    const seen = new Set<string>();
    const out: HomeSectionState[] = [];
    for (const row of parsed) {
      const id = typeof row?.id === "string" ? row.id : "";
      if (!IDS.has(id) || seen.has(id)) continue;
      seen.add(id);
      out.push({ id: id as HomeSectionId, visible: row?.visible !== false });
    }
    for (const s of HOME_SECTIONS) if (!seen.has(s.id)) out.push({ id: s.id, visible: true });
    return out;
  } catch {
    return DEFAULT_HOME_SECTIONS;
  }
}
