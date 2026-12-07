// مواعيد المتجر المكتوبة (hours_ar/hours_en) هي المصدر الوحيد لسطر المواعيد في الفوتر
// وصفحة التواصل. الفروع ليها مواعيدها الخاصة اللي بتظهر في صفحة الفروع بس،
// والدالة دي بتلاقي الفروع اللي مواعيدها مختلفة عن مواعيد المتجر عشان الشاشات تنبّه.
import type { L10n } from "./types";

type BranchHoursRow = {
  name_ar?: string; name_en?: string; hours_ar?: string; hours_en?: string; visible?: boolean;
};

export type BranchHoursDiff = { ar: string; en: string; hours: L10n };

// الفروع الظاهرة اللي بتقول مواعيد مختلفة عن مواعيد المتجر.
// الفرع اللي مواعيده فاضية ما بيعتبرش تعارض — هو مش بيقول حاجة أصلًا.
export function branchesDifferingFromStore(stored: L10n, branches: BranchHoursRow[]): BranchHoursDiff[] {
  const sAr = (stored.ar ?? "").trim();
  const sEn = (stored.en ?? "").trim();
  if (!sAr && !sEn) return [];
  return branches
    .filter((b) => b.visible !== false)
    .map((b) => ({
      ar: (b.name_ar ?? "").trim(),
      en: (b.name_en ?? "").trim(),
      hours: { ar: (b.hours_ar ?? "").trim(), en: (b.hours_en ?? "").trim() },
    }))
    .filter((b) => (b.hours.ar || b.hours.en) && (b.hours.ar !== sAr || b.hours.en !== sEn));
}
