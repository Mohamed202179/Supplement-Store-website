// شريط اللوجوهات في الرئيسية: صف بيلف، صور بس من غير أي أسماء ماركات.
// الصور بتيجي من إعدادات الموقع (تعديلها من الأدمن: إضافة/تغيير/حذف صورة)،
// ولو مفيش حاجة محفوظة بتظهر العشرين لوجو الافتراضية. المقاسات من computed styles
// القالب (1440 و390)، وكل اللوجوهات بنفس الارتفاع المرئي جوه بلاطة مقاسها ثابت
// من غير أي تمدد: الصورة بتحافظ على نسبها (object-fit: contain).
import { DEFAULT_BRAND_LOGOS } from "@/lib/brandLogos";

export default function DdBrands({ lang, logos }: { lang: "ar" | "en"; logos?: string[] }) {
  const ar = lang === "ar";
  const list = (logos && logos.length ? logos : DEFAULT_BRAND_LOGOS).filter(Boolean);
  if (!list.length) return null;
  const set = (dup: boolean) => (
    <div className="dd-bm-set" aria-hidden={dup || undefined}>
      {list.map((src, i) => (
        <span key={`${src}-${i}`} className="dd-bl">
          <span className="dd-bl-plate">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" loading="eager" decoding="async" />
          </span>
        </span>
      ))}
    </div>
  );
  return (
    <section className="container-x mt-14">
      <h2 className="dd-bs-head">{ar ? "تسوق حسب الماركة" : "Shop by brand"}</h2>
      <div className="dd-bm">
        {/* مدة اللف على نفس سرعة القالب (~29px في الثانية): بتزيد مع عدد الصور */}
        <div className="dd-bm-track" style={{ animationDuration: `${Math.round(list.length * 7.5)}s` }}>
          {set(false)}
          {set(true)}
        </div>
      </div>
    </section>
  );
}
