import type { Lang, L10n } from "./types";
export const t = (v: L10n | string, lang: Lang) => (typeof v === "string" ? v : v[lang]);
export function money(n: number, lang: Lang) {
  const s = Math.round(n).toLocaleString(lang === "ar" ? "ar-EG" : "en-US");
  return lang === "ar" ? `${s} ج.م` : `LE ${s}`;
}
export const num = (n: number, lang: Lang) => n.toLocaleString(lang === "ar" ? "ar-EG" : "en-US");
