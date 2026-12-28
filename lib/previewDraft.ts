// ثوابت وقراءة مسودة المعاينة — من غير أي حاجة من next/headers، عشان الشاشات
// اللي في المتصفح (زرار «معاينة») تقدر تقرا المفاتيح دي بأمان.
export const PREVIEW_COOKIE = "dd_preview";
export const PREVIEW_PARTS = "dd_preview_n";
export const PREVIEW_MAX_AGE = 600; // 10 دقايق

// الكوكي الواحد أقصى طوله ~4 كيلو، فالمسودة بتتقسم على أكتر من كوكي.
export const PREVIEW_CHUNK = 3000;
export const PREVIEW_MAX_PARTS = 12;

// مفاتيح خاصة في المسودة: الصفحات ولينكات الموقع مش مفاتيح إعدادات، فبنسافرها
// في نفس الكوكي بشكل JSON تحت مفتاحين محجوزين، والمسار اللي المعاينة تفتحه.
export const PREVIEW_PAGES_KEY = "__pages";
export const PREVIEW_LINKS_KEY = "__links";
export const PREVIEW_PATH_KEY = "__path";

// صفحات الموقع (about / faq / …) اللي لسه ما اتحفظتش: { slug: {title_ar,title_en,body_ar,body_en} }
export function parseDraftPages(draft: Record<string, string> | null | undefined): Record<string, { title_ar: string; title_en: string; body_ar: string; body_en: string }> | null {
  const raw = draft?.[PREVIEW_PAGES_KEY];
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const out: Record<string, { title_ar: string; title_en: string; body_ar: string; body_en: string }> = {};
    for (const [slug, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!v || typeof v !== "object") continue;
      const r = v as Record<string, unknown>;
      const pick = (k: string) => (typeof r[k] === "string" ? (r[k] as string) : "");
      out[slug] = { title_ar: pick("title_ar"), title_en: pick("title_en"), body_ar: pick("body_ar"), body_en: pick("body_en") };
    }
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
}

// لينكات الهيدر والفوتر اللي لسه ما اتحفظتش.
export function parseDraftLinks(draft: Record<string, string> | null | undefined): { header?: unknown[]; footer?: unknown[] } | null {
  const raw = draft?.[PREVIEW_LINKS_KEY];
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { header?: unknown; footer?: unknown };
    if (!parsed || typeof parsed !== "object") return null;
    const out: { header?: unknown[]; footer?: unknown[] } = {};
    const objs = (a: unknown) => Array.isArray(a) ? a.filter((x) => x && typeof x === "object" && !Array.isArray(x)) : undefined;
    out.header = objs(parsed.header);
    out.footer = objs(parsed.footer);
    return out;
  } catch {
    return null;
  }
}

// الصفحة اللي المعاينة تفتحها (فاضية = الرئيسية).
export function draftPath(draft: Record<string, string> | null | undefined): string {
  const raw = (draft?.[PREVIEW_PATH_KEY] ?? "").trim();
  return /^\/[a-z0-9-]*$/.test(raw) ? raw : "";
}
