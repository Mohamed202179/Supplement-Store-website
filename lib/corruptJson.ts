// تمييز «القيمة المحفوظة تالفة» عن «مفيش قيمة»: الـparsers بتاعة الموقع
// العام بترجع افتراضي/فاضي عشان الزائر ما ينكسرش، بس شاشة الأدمن لازم
// تعرف إن المحفوظ موجود وتالف فتقفل الحفظ بدل ما أول حفظ يمسح الأصل
// القابل للإصلاح يدويًا.
export function corruptJsonArray(raw?: string | null): boolean {
  const text = (raw ?? "").trim();
  if (!text) return false;
  try { return !Array.isArray(JSON.parse(text)); } catch { return true; }
}
export function corruptJsonObject(raw?: string | null): boolean {
  const text = (raw ?? "").trim();
  if (!text) return false;
  try {
    const v = JSON.parse(text) as unknown;
    return !v || typeof v !== "object" || Array.isArray(v);
  } catch { return true; }
}
export const CORRUPT_MSG = {
  ar: "القيمة المحفوظة دي شكلها تالف، فالحفظ مقفول عشان ما نمسحش الأصل. كلّم المطوّر يصلّحها من مصدرها.",
  en: "The saved value looks corrupted, so saving is locked to avoid wiping the original. Ask the developer to fix it at the source.",
};
