// آراء العملاء: مفتاح واحد في إعدادات الموقع فيه مصفوفة JSON.
// المفتاح بيبدأ بـ ui_ لأن ده النوع الوحيد المسموح بيه في حفظ الإعدادات
// والقراءة العامة، ومش بينتهي بـ _ar/_en فمش بيتقرأ كتعديل نص.
// صفر آراء = القسم ما يظهرش خالص. مفيش أي رأي أو اسم أو تقييم بيتألف في الكود.
export type SiteReview = {
  id: string;
  text: string;
  name: string;
  city: string;
  rating: number;   // 1..5
  product: string;  // «اشترى: ...» — فاضي = السطر ما يظهرش
  verified: boolean; // «عملية شراء موثقة» — بتتحدد من الأدمن، مش بتتافتراض
  date: string;     // yyyy-mm-dd
};

export const REVIEWS_KEY = "ui_reviews_json";

function clean(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function parseReviews(raw: string | undefined): SiteReview[] {
  const text = (raw ?? "").trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) return [];
    const out: SiteReview[] = [];
    for (const row of parsed) {
      if (!row || typeof row !== "object") continue;
      const name = clean((row as any).name, 80);
      const body = clean((row as any).text, 1200);
      if (!name || !body) continue; // رأي بدون اسم أو بدون كلام ما يتعرضش
      const n = Number((row as any).rating);
      out.push({
        id: clean((row as any).id, 40) || `${name}-${out.length}`,
        text: body,
        name,
        city: clean((row as any).city, 60),
        rating: Number.isFinite(n) ? Math.min(5, Math.max(1, Math.round(n))) : 5,
        product: clean((row as any).product, 120),
        verified: (row as any).verified === true,
        date: clean((row as any).date, 10),
      });
    }
    // الأحدث الأول لما يكون فيه تاريخ.
    return out.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  } catch {
    return [];
  }
}

export function serializeReviews(list: SiteReview[]): string {
  return JSON.stringify(list);
}
