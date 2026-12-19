// عرض الترحيب (نافذة الخصم): الكود والنسبة بيتحددوا من إعدادات الموقع.
// النافذة ما بتفتحش خالص لو مفيش كود، أو لو الكود مش شغال في الكوبونات فعلاً —
// عشان مفيش وعد بخصم مش موجود. النسبة اللي تظهر هي اللي هتتطبق عند الدفع.
export const OFFER_CODE_KEY = "ui_offer_code";
export const OFFER_PERCENT_KEY = "ui_offer_percent";

export type SiteOffer = { code: string; percent: number };

export function parseOffer(m: Record<string, string | undefined>): SiteOffer {
  const code = (m[OFFER_CODE_KEY] ?? "").trim().toUpperCase().slice(0, 40);
  const n = Number((m[OFFER_PERCENT_KEY] ?? "").trim());
  return { code, percent: Number.isFinite(n) && n > 0 && n < 100 ? Math.round(n) : 0 };
}
