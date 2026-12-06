// الخطوط المتاحة: كلها بتتحمّل مع الموقع نفسه (مفيش طلب لجوجل من متصفح الزائر).
// القيمة اللي بتتحفظ في الإعدادات هي id، والمتغير هو اللي بيتحط في --font-app.
export type SiteFont = "cairo" | "tajawal" | "almarai" | "ibm_plex_arabic";

export const SITE_FONTS: { id: SiteFont; ar: string; en: string; cssVar: string; sample: string }[] = [
  { id: "cairo", ar: "Cairo (الحالي)", en: "Cairo (current)", cssVar: "--font-cairo", sample: "ديلي دوز — جرعتك اليومية من القوة" },
  { id: "tajawal", ar: "Tajawal", en: "Tajawal", cssVar: "--font-tajawal", sample: "ديلي دوز — جرعتك اليومية من القوة" },
  { id: "almarai", ar: "Almarai", en: "Almarai", cssVar: "--font-almarai", sample: "ديلي دوز — جرعتك اليومية من القوة" },
  { id: "ibm_plex_arabic", ar: "IBM Plex Sans Arabic", en: "IBM Plex Sans Arabic", cssVar: "--font-plex-arabic", sample: "ديلي دوز — جرعتك اليومية من القوة" },
];

export const isSiteFont = (v: string): v is SiteFont => SITE_FONTS.some((f) => f.id === v);
