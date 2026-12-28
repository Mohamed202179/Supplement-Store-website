// عرض الترحيب (نافذة الخصم): الكود والنسبة وصورة النافذة بيتحددوا من إعدادات الموقع.
// النافذة ما بتفتحش خالص لو مفيش كود، أو لو الكود مش شغال في الكوبونات فعلاً —
// عشان مفيش وعد بخصم مش موجود. النسبة اللي تظهر هي اللي هتتطبق عند الدفع.
export const OFFER_CODE_KEY = "ui_offer_code";
export const OFFER_PERCENT_KEY = "ui_offer_percent";
// صورة النافذة: نفس صندوق الصور اللي بيستخدمه هيرو البانرات. فاضية = البلوك الحالي زي ما هو.
export const OFFER_IMAGE_KEY = "ui_offer_image";

export type SiteOffer = { code: string; percent: number; image: string };

// لينك صورة مقبول: http(s) أو مسار من جذر الموقع. أي حاجة تانية بتترمي.
const imgUrl = (v: string) => (/^https?:\/\/\S+$/i.test(v) || v.startsWith("/") ? v : "");

export function parseOffer(m: Record<string, string | undefined>): SiteOffer {
  const code = (m[OFFER_CODE_KEY] ?? "").trim().toUpperCase().slice(0, 40);
  const n = Number((m[OFFER_PERCENT_KEY] ?? "").trim().replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0)).replace(/٫/g, "."));
  return {
    code,
    percent: Number.isFinite(n) && n > 0 && n < 100 ? Math.round(n) : 0,
    image: imgUrl((m[OFFER_IMAGE_KEY] ?? "").trim()),
  };
}
