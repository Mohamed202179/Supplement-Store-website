// أرقام الشحن من مكان واحد: إعدادات المتجر اللي المالك بيحفظها من لوحة التحكم
// (shipping_flat / free_shipping_from). السلة وصفحة السلة والدرج وصفحة الدفع كلهم
// بياخدوا نفس الرقم اللي صفحة الدفع بتحسب بيه، فمستحيل رقم يختلف عن التاني. مفيش أي
// رقم شحن مكتوب في الكود: لو الإعدادات ما وصلتش، الشاشات بتقول «يتحسب عند الدفع».
import { num } from "./format";
import type { Lang } from "./types";

export interface ShippingNumbers { shippingFlat: number; freeFrom: number }

// الشحن بيتحسب على الصافي بعد كل الخصومات (قرار المالك 2026-12-29: توحيد
// عرض الموقع على حساب قاعدة البيانات — الشحن المجاني من الحد على الصافي
// بعد خصم الكوبون، وسعر الباندل نفسه بعد توفيره). السلة الفاضية ببلاش،
// والصافي اللي يوصل للحد بالظبط أو يعدّيه شحنه مجاني (>= الحد).
export function shippingFor(net: number, s: ShippingNumbers): number {
  // الصافي صفر بكوبون بيغطي المجموع: القاعدة بتحسب الشحن الثابت، فالعرض
  // زيها بالحرف. السلة الفاضية شاشاتها منفصلة ومش بتعرض سطر شحن.
  return net >= s.freeFrom ? 0 : s.shippingFlat;
}

// فاضل كام عشان الشحن يبقى مجاني (صفر لو وصل).
export function leftForFreeShipping(net: number, s: ShippingNumbers): number {
  return Math.max(0, s.freeFrom - net);
}

// الشريط اللي في الدرج: نسبة الوصول للشحن المجاني.
export function freeShippingProgress(net: number, s: ShippingNumbers): number {
  if (s.freeFrom <= 0) return 100;
  return Math.min(100, (net / s.freeFrom) * 100);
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
    .replace(/\{\s*(free|free_shipping_from)\s*\}/gi, s.freeFrom > 0 ? num(s.freeFrom, lang) : "")
    .replace(/\{\s*(flat|shipping_flat)\s*\}/gi, s.shippingFlat > 0 ? num(s.shippingFlat, lang) : "")
    // بنضغط المسافات الزيادة جوّه السطر بس — الأسطر الفاضية هي اللي بتفصل
    // العناوين والنقط في صفحات الموقع، ولو اتشالت الصفحة بتطلع فقرة واحدة
    // وعلامات «##» بتظهر نص عادي (زي صفحة الأسئلة الشائعة).
    .replace(/[ \t]{2,}/g, " ");
}

// صياغة «فوق الحد» القديمة لسه محفوظة في نصوص المالك (الشريط المتحرك وصفحة
// الشحن)، والحساب نفسه من زمان >= الحد. بنصلّح الصياغة وقت العرض بس —
// النص المخزّن ما بيتلمسش، ولو المالك كتب صياغته بنفسه ما بتتطابقش فبتظهر
// زي ما كتبها. نفس فكرة lib/paymentWording.
export function fixFreeShippingWording(text: string, lang: Lang): string {
  if (!text) return text;
  if (lang === "ar") {
    const fixed = text
      .replace(/للطلبات فوق (?=[\d٠-٩{])/g, "للطلبات من ")
      .replace(/شحن مجاني فوق (?=[\d٠-٩{])/g, "شحن مجاني من ");
    // الحساب على الصافي بعد الخصومات (قرار المالك): الصياغة المحفوظة من
    // غير «بعد الخصومات» بتتكمّل وقت العرض بس، والمخزّن ما بيتلمسش.
    if (fixed.includes("بعد الخصومات")) return fixed;
    // الصياغات المحفوظة في FAQ/الشحن/الشروط: «ومجاني للطلبات من ٣٬٠٠٠ ج.م»
    // من غير كلمة «شحن» قبلها — بتتكمّل زي الشريط بالظبط.
    return fixed
      .replace(/(شحن مجاني للطلبات من [\d٠-٩,٬]+ ج\.م)/g, "$1 بعد الخصومات")
      .replace(/(مجاني للطلبات من [\d٠-٩,٬]+ ج\.م)(?! بعد الخصومات)/g, "$1 بعد الخصومات");
  }
  const keepCase = (m: string) => (m[0] === m[0].toUpperCase() ? "Free shipping from " : "free shipping from ");
  const fixedEn = text
    .replace(/free shipping over (?=(?:LE\s*)?[\d{])/gi, keepCase)
    .replace(/free over (?=(?:LE\s*)?[\d{])/gi, (m) => (m[0] === m[0].toUpperCase() ? "Free from " : "free from "));
  if (/after discounts/i.test(fixedEn)) return fixedEn;
  // نفس تكملة الصياغة المحفوظة «free from LE 3,000» في FAQ/الشحن/الشروط.
  return fixedEn
    .replace(/(free shipping from LE [\d,]+)/gi, "$1 after discounts")
    .replace(/(\bfree from LE [\d,]+)(?! after discounts)/gi, "$1 after discounts");
}
