// الخطوط المتاحة: كلها بتتحمّل مع الموقع نفسه (مفيش طلب لجوجل من متصفح الزائر).
import { brand } from "./brand";
// القيمة اللي بتتحفظ في الإعدادات هي id، والمتغير هو اللي بيتحط في --font-app.
export type SiteFont = "cairo" | "tajawal" | "almarai" | "ibm_plex_arabic";

// سطر المعاينة بياخد اسم البراند وشعاره من ملف البراند، مش نص مكتوب هنا.
const sample = `${brand.name.ar} — ${brand.heroTitle.ar}`;

export const SITE_FONTS: { id: SiteFont; ar: string; en: string; cssVar: string; sample: string }[] = [
  { id: "cairo", ar: "Cairo (الحالي)", en: "Cairo (current)", cssVar: "--font-cairo", sample },
  { id: "tajawal", ar: "Tajawal", en: "Tajawal", cssVar: "--font-tajawal", sample },
  { id: "almarai", ar: "Almarai", en: "Almarai", cssVar: "--font-almarai", sample },
  { id: "ibm_plex_arabic", ar: "IBM Plex Sans Arabic", en: "IBM Plex Sans Arabic", cssVar: "--font-plex-arabic", sample },
];

export const isSiteFont = (v: string): v is SiteFont => SITE_FONTS.some((f) => f.id === v);
