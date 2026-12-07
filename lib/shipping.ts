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

// أي نص المالك بيكتبه (الشريط المتحرك، صفحة الشحن، نصوص الموقع) يقدر يستخدم
// {free} أو {free_shipping_from} لرقم الشحن المجاني، و{flat} أو {shipping_flat}
// لسعر الشحن. الرقم بيتحسب وقت العرض من الإعدادات، فمش محتاج يفتكر يعدّل النص.
export function fillShippingNumbers(text: string, s: ShippingNumbers, lang: Lang): string {
  if (!text) return text;
  return text
    .replace(/\{\s*(free|free_shipping_from)\s*\}/gi, num(s.freeFrom, lang))
    .replace(/\{\s*(flat|shipping_flat)\s*\}/gi, num(s.shippingFlat, lang));
}
