// أرقام الشحن من مكان واحد: إعدادات المتجر اللي المالك بيحفظها من لوحة التحكم
// (shipping_flat / free_shipping_from). السلة وصفحة السلة والدرج وصفحة الدفع كلهم
// بيقرأوا من هنا، فمستحيل رقم يختلف عن التاني. الأرقام الوحيدة المكتوبة في الكود هي
// أرقام البراند الافتراضية، وبتتستخدم بس لو المتجر عمره ما حفظ رقم.
import { brand } from "./brand";
import { num } from "./format";
import type { Lang } from "./types";

export interface ShippingNumbers { shippingFlat: number; freeFrom: number }

// الاحتياطي الوحيد: نفس الأرقام اللي صفحة الدفع كانت بترجع لها.
export const DEFAULT_SHIPPING: ShippingNumbers = {
  shippingFlat: brand.commerce.shippingFlat,
  freeFrom: brand.commerce.freeFrom,
};

// الشحن اللي بيتحسب على مجموع معين: السلة الفاضية والشحن فوق الحد ببلاش.
export function shippingFor(subtotal: number, s: ShippingNumbers): number {
  return subtotal <= 0 || subtotal >= s.freeFrom ? 0 : s.shippingFlat;
}

// فاضل كام عشان الشحن يبقى مجاني (صفر لو وصل).
export function leftForFreeShipping(subtotal: number, s: ShippingNumbers): number {
  return Math.max(0, s.freeFrom - subtotal);
}

// الشريط اللي في الدرج: نسبة الوصول للشحن المجاني.
export function freeShippingProgress(subtotal: number, s: ShippingNumbers): number {
  if (s.freeFrom <= 0) return 100;
  return Math.min(100, (subtotal / s.freeFrom) * 100);
}

// الرقم لو اتكتب جوه القوسين بنفسه ({3000} أو {٣٬٠٠٠} أو {٣٠٠٠})، بنعرف نرجّعه
// رمز تاني: ده بيحصل لما حد يفتكر إن القوسين هما الرمز ويكتب الرقم جواهم. بنقارن
// الرقم باللي في الإعدادات، فالنص بيرجع {free} / {flat} وميتجمّدش على رقم قديم.
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function figureInBraces(raw: string): number | null {
  const latin = raw.replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
  const clean = latin.replace(/[\s,٬٫]/g, (c) => (c === "٫" ? "." : ""));
  if (!/^[0-9]+(\.[0-9]+)?$/.test(clean)) return null;
  return Number(clean);
}

// بيحوّل أي رقم محصور بين قوسين ومساوي لرقم من الإعدادات للرمز بتاعه.
export function retokenizeShipping(text: string, s: ShippingNumbers): string {
  if (!text) return text;
  return text.replace(/\{\s*([^{}\n]{1,24}?)\s*\}/g, (whole, inner: string) => {
    const n = figureInBraces(inner);
    if (n === null) return whole;
    if (s.freeFrom > 0 && n === s.freeFrom) return "{free}";
    if (s.shippingFlat > 0 && n === s.shippingFlat) return "{flat}";
    return whole;
  });
}

// أي نص المالك بيكتبه (الشريط المتحرك، صفحة الشحن، نصوص الموقع) يقدر يستخدم
// {free} أو {free_shipping_from} لرقم الشحن المجاني، و{flat} أو {shipping_flat}
// لسعر الشحن. الرقم بيتحسب وقت العرض من الإعدادات، فمش محتاج يفتكر يعدّل النص.
// القوسين مش بيتعرضوا أبدًا: لو جواهم رقم، بيتحوّل للرقم الصح من الإعدادات.
export function fillShippingNumbers(text: string, s: ShippingNumbers, lang: Lang): string {
  if (!text) return text;
  return retokenizeShipping(text, s)
    .replace(/\{\s*(free|free_shipping_from)\s*\}/gi, num(s.freeFrom, lang))
    .replace(/\{\s*(flat|shipping_flat)\s*\}/gi, num(s.shippingFlat, lang));
}
