// بانرات الهيرو التلاتة (الهيرو، عرض الأسبوع، استشارة واتساب) بقت بتاعة المالك:
// لكل شريحة صورة وشارة وعنوان ووصف واسم زرار ولينك، وكلها بتتخزن في مفتاح واحد
// ui_dd_slides_json وبتتقري في مكان واحد (lib/site.ts → DdHero).
// أي خانة فاضية معناها «زي ما هو»: الصفحة بترجع للنص أو الصورة الافتراضية،
// فالمحتوى الحالي ما بيتغيّرش لحد ما المالك يكتب حاجة بنفسه.
export const DD_SLIDES_KEY = "ui_dd_slides_json";

export type DdSlideText = {
  img: string;          // صورة الموبايل (وبتستخدم للديسكتوب لو مفيش صورة ديسكتوب)
  img_desktop: string;  // صورة الديسكتوب (اختياري)
  badge_ar: string; badge_en: string;
  title_ar: string; title_en: string;
  text_ar: string; text_en: string;
  btn_ar: string; btn_en: string;
  href: string;
};

// نفس صور القالب اللي كانت مكتوبة في الكود — بتفضل الافتراضي لو المالك ما رفعش صورة.
export const DD_SLIDE_IMAGES = [
  "https://images.pexels.com/photos/3838389/pexels-photo-3838389.jpeg?auto=compress&cs=tinysrgb&w=1600",
  "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=1600&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=1600&q=80&auto=format&fit=crop",
] as const;

export const EMPTY_SLIDE: DdSlideText = {
  img: "", img_desktop: "", badge_ar: "", badge_en: "", title_ar: "", title_en: "",
  text_ar: "", text_en: "", btn_ar: "", btn_en: "", href: "",
};

const str = (v: unknown, max = 800) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// لينك صورة مقبول: http(s) أو مسار من جذر الموقع. أي حاجة تانية بتترمي.
const imgUrl = (v: string) => (/^https?:\/\/\S+$/i.test(v) || v.startsWith("/") ? v : "");

export function parseDdSlides(raw: string | undefined): DdSlideText[] {
  let arr: unknown = [];
  try { arr = JSON.parse(raw || "[]"); } catch { arr = []; }
  const list = Array.isArray(arr) ? arr : [];
  return [0, 1, 2].map((i) => {
    const o = (list[i] && typeof list[i] === "object" ? list[i] : {}) as Record<string, unknown>;
    return {
      img: imgUrl(str(o.img, 500)),
      img_desktop: imgUrl(str(o.img_desktop, 500)),
      badge_ar: str(o.badge_ar, 120), badge_en: str(o.badge_en, 120),
      title_ar: str(o.title_ar), title_en: str(o.title_en),
      text_ar: str(o.text_ar), text_en: str(o.text_en),
      btn_ar: str(o.btn_ar, 60), btn_en: str(o.btn_en, 60),
      href: str(o.href, 500),
    };
  });
}

export function serializeDdSlides(slides: DdSlideText[]): string {
  return JSON.stringify(parseDdSlides(JSON.stringify(slides)));
}
