// ترتيب الباكدجات اليدوي: المالك بيرتّب الباكدجات بنفسه من شاشة الأدمن،
// والترتيب بيتخزن في إعدادات الموقع (مفتاح ui_bundles_order) كقايمة IDs.
// القاعدة: اللي في القايمة الأول وبنفس ترتيبها، وأي باكدج مش في القايمة
// بيتحط بعدهم بترتيب السعر (زي ما كان الموقع بيعمل قبل كده).
// مفيش جدول جديد ومفيش تغيير على أي بيانات باكدج — مفتاح إعدادات بس.
export const BUNDLE_ORDER_KEY = "ui_bundles_order";

// القايمة ممكن تكون فاضية أو قديمة أو مكسورة، فبنقرا منها النصوص الصح بس.
export function parseBundleOrder(raw: string | null | undefined): string[] {
  const text = (raw ?? "").trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const v of parsed) {
      if (typeof v !== "string") continue;
      const id = v.trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
    return out;
  } catch {
    return [];
  }
}

// نفس قاعدة الموقع: قايمة المالك الأول، والباقي بترتيب السعر.
// الفرز مستقر، فالباقي بيفضل زي ما رجع من القاعدة (سعر تصاعدي).
export function sortBundlesByOrder<T extends { id: string }>(rows: T[], order: string[]): T[] {
  if (order.length === 0) return rows;
  const pos = new Map<string, number>();
  order.forEach((id, i) => { if (!pos.has(id)) pos.set(id, i); });
  const picked: T[] = [];
  const rest: T[] = [];
  for (const r of rows) (pos.has(r.id) ? picked : rest).push(r);
  picked.sort((a, b) => (pos.get(a.id) ?? 0) - (pos.get(b.id) ?? 0));
  return [...picked, ...rest];
}
