import type { Lang, L10n } from "./types";
// أي نص أو رقم جاي من كتالوج البراند ممكن يكون null (منتج من غير ماركة أو سعر في قاعدة البراند)،
// فالعرض هنا بيتحمّل القيمة الناقصة بدل ما الصفحة تقع.
export const t = (v: L10n | string | null | undefined, lang: Lang) => (typeof v === "string" ? v : (v?.[lang] || v?.[lang === "ar" ? "en" : "ar"] || ""));
const safe = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) ? n : 0);
export function money(n: number, lang: Lang) {
  const s = Math.round(safe(n)).toLocaleString(lang === "ar" ? "ar-EG" : "en-US");
  return lang === "ar" ? `${s} ج.م` : `LE ${s}`;
}
export const num = (n: number, lang: Lang) => safe(n).toLocaleString(lang === "ar" ? "ar-EG" : "en-US");
// زي money بس بيسيب القروش لو الرقم مش صحيح (٦٥٧٫٠٣)، عشان سطور الباكدج
// (قبل/بعد لكل منتج) تجمع للباكدل بالظبط في الكارت وصفحة الباكدج.
export function moneyExact(n: number, lang: Lang) {
  const v = Math.round(safe(n) * 100) / 100;
  const loc = lang === "ar" ? "ar-EG" : "en-US";
  const s = Number.isInteger(v) ? v.toLocaleString(loc) : v.toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return lang === "ar" ? `${s} ج.م` : `LE ${s}`;
}
// عدد المنتجات بصياغة عربية صح: منتج / منتجان / ٣–١٠ منتجات / ١١+ منتجًا
// (قبل كده «٢٢ منتجات» و«١٧٠ منتجات» على بلاطات الأقسام).
// أرقام عربية-هندية لنص جاي من الإعدادات/الأدمن (مواعيد التواصل
// «يوميًا من 9 ص إلى 3 ص»): العرض بس بيتحوّل، والنص المخزّن وقيمته
// ما بيتلمسوش. الإنجليزي يفضل زي ما هو.
export const arDigits = (s: string, lang: Lang) =>
  lang === "ar" ? s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]) : s;
// نفس التحويل لنص محتوى طويل (وصف منتج/صفحة ثابتة): الأرقام الغربية في
// المحتوى العربي بتبقى مشرقية زي الواجهة، بس رقم تليفون طويل أو إيميل
// بيفضل زي ما هو عشان يتنسخ ويتداس عليه صح. عرض فقط، المحفوظ ما بيتلمسش.
export function arDigitsText(s: string, lang: Lang): string {
  if (lang !== "ar" || !s) return s;
  return s.split(/(\s+)/).map((tok, i, toks) =>
    // كود دولة قبل رقم طويل («+20 1090663336») بيعدي كله لاتيني زي
    // الفوتر، بدل مخلوط «+٢٠ 1090663336» في صفحة الخصوصية.
    tok.includes("@") || /\d{7,}/.test(tok) ||
    (/^\+?[0-9]+$/.test(tok) && /\d{7,}/.test(toks[i + 2] ?? ""))
      ? tok
      : arDigits(tok, lang)
          // ٪ والفاصلة العشرية/الآلاف العربية جوه الأرقام المعربة:
          // «٩٩.٩٢%» بتبقى «٩٩٫٩٢٪» و«١,٠٠٠» بتبقى «١٬٠٠٠». عرض فقط.
          .replace(/([٠-٩])\s*%/g, "$1٪")
          .replace(/([٠-٩])\.([٠-٩])/g, "$1٫$2")
          .replace(/([٠-٩]),(?=[٠-٩]{3}(?:[^٠-٩]|$))/g, "$1٬"),
  ).join("");
}
// كلمات وحدات إنجليزية باقية جوه محتوى عربي حر (وصف منتج مثلًا: «٦٠
// servings») بتتعرض بالعربي. عرض فقط، المحفوظ ما بيتلمسش.
export function arContentUnits(s: string, lang: Lang): string {
  if (lang !== "ar" || !s) return s;
  return s
    .replace(/([٠-٩0-9]+)\s*servings?\b/gi, "$1 حصة")
    .replace(/\bservings\b/gi, "حصص")
    .replace(/\bserving\b/gi, "حصة")
    .replace(/([٠-٩0-9]+)\s*capsules?\b/gi, "$1 كبسولة")
    .replace(/\bcapsules\b/gi, "كبسولات")
    .replace(/\bcapsule\b/gi, "كبسولة")
    .replace(/([٠-٩0-9]+)\s*tablets?\b/gi, "$1 قرص")
    .replace(/\btablets\b/gi, "أقراص")
    .replace(/\btablet\b/gi, "قرص")
    .replace(/([٠-٩0-9]+)\s*heaped scoops?\b/gi, "$1 سكوب ممتلئ")
    .replace(/\bheaped scoops?\b/gi, "سكوب ممتلئ")
    .replace(/([٠-٩0-9]+)\s*scoops?\b/gi, "$1 سكوب")
    .replace(/\bscoops\b/gi, "سكوب")
    // وحدات وزن/حجم لاتينية بعد رقم في النص الحر («٤٩ g»/«٢٠٠ ml»):
    // نفس تعريب المواضع المهيكلة (variantPick AR_UNITS). kg/mg قبل g
    // عشان «500mg» ما تتفكش «500m جم». عرض فقط، وما بتتطبقش على
    // أسماء منتجات/نكهات (النداء من حقول المحتوى بس).
    .replace(/([٠-٩0-9]+(?:[.,٫][٠-٩0-9]+)?)\s*kg\b/gi, "$1 كجم")
    .replace(/([٠-٩0-9]+(?:[.,٫][٠-٩0-9]+)?)\s*mg\b/gi, "$1 مجم")
    .replace(/([٠-٩0-9]+(?:[.,٫][٠-٩0-9]+)?)\s*ml\b/gi, "$1 مل")
    .replace(/([٠-٩0-9]+(?:[.,٫][٠-٩0-9]+)?)\s*g\b/gi, "$1 جم")
    .replace(/([٠-٩0-9]+)\s*mesh\b/gi, "$1 مش")
    .replace(/([٠-٩0-9]+)\s*softgels?\b/gi, "$1 كبسولة جيلاتينية")
    .replace(/\bsoftgels\b/gi, "كبسولات جيلاتينية")
    .replace(/\bsoftgel\b/gi, "كبسولة جيلاتينية")
    .replace(/½\s*سكوب/g, "نص سكوب");
}
// طبقة توحيد عرض للنصوص القصيرة الجاية من إعدادات/محتوى محفوظ (شريط ثقة،
// وصف ميتا، عناوين أقسام، FAQ الرئيسية): أرقام مشرقية و٪ وإملاء «أسعار
// مميزة». عرض فقط — النص المحفوظ ما بيتلمسش، والإنجليزي زي ما هو.
export function arDisplayText(s: string, lang: Lang): string {
  if (lang !== "ar" || !s) return s;
  return arDigitsText(s, lang)
    .replace(/([٠-٩])\s*%/g, "$1٪")
    .replace(/اسعار\s+مميزه/g, "أسعار مميزة")
    .replace(/أسعار\s+مميزه/g, "أسعار مميزة")
    .replace(/اسعار\s+مميزة/g, "أسعار مميزة");
}
export function productCount(n: number, lang: Lang) {
  const c = Math.round(safe(n));
  if (lang !== "ar") return `${num(c, lang)} ${c === 1 ? "product" : "products"}`;
  const noun = c === 0 ? "منتج" : c === 1 ? "منتج" : c === 2 ? "منتجان" : c >= 3 && c <= 10 ? "منتجات" : "منتجًا";
  return `${num(c, lang)} ${noun}`;
}
