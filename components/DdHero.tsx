"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { num } from "@/lib/format";
import { useTr } from "./TextProvider";
import type { Lang } from "@/lib/types";
import { DD_SLIDE_IMAGES, type DdSlideText } from "@/lib/ddSlides";

// صور الهيرو الافتراضية: نفس صور القالب. أي شريحة المالك رفع لها صورة بتاخد صورته.
const [HERO_IMG, DEAL_IMG, CONSULT_IMG] = DD_SLIDE_IMAGES;

type Props = {
  lang: Lang;
  title: string;
  text: string;
  shopHref: string;
  ctaHref: string;
  ctaLabel: string;
  dealMaxDiscount: number | null;
  dealHref: string;
  whatsapp: string;
  // منتج حقيقي بيظهر في شريحة الوسط لما مفيش أي خصم في الكتالوج:
  // سعره الحقيقي بس، من غير نسبة خصم ولا سعر مشطوب.
  spotlight: { name: string; price: string; href: string } | null;
  // اللي المالك كتبه في الأدمن لكل شريحة (صورة/شارة/عنوان/وصف/زرار). الفاضي = الافتراضي.
  slides: DdSlideText[];
};

// هيرو ديلي دوز: نفس تصميم القالب الجديد — سلايدر ٣ شرائح (الهيرو، عرض الأسبوع،
// استشارة واتساب) — بمحتوى الموقع نفسه: العنوان والوصف من إعدادات المالك،
// وأكبر خصم محسوب من الكتالوج الحقيقي، ورقم واتساب من الإعدادات.
export default function DdHero({ lang, title, text, shopHref, dealMaxDiscount, dealHref, whatsapp, spotlight, slides: slidesText }: Props) {
  const tr = useTr();
  const ar = lang === "ar";
  const slides = 3;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [navTick, setNavTick] = useState(0);
  const goTo = (n: number) => { setI(((n % slides) + slides) % slides); setNavTick((t) => t + 1); };
  const [countdown, setCountdown] = useState("");
  const x0 = useRef(0);
  const sign = ar ? 1 : -1;

  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => { if (!document.hidden) setI((n) => (n + 1) % slides); }, 6500);
    return () => clearInterval(id);
  }, [paused, slides, navTick]);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date(now);
      end.setDate(now.getDate() + ((7 - now.getDay()) % 7 || 7));
      end.setHours(23, 59, 59, 0);
      const d = Math.max(0, end.getTime() - now.getTime());
      const days = Math.floor(d / 86400000), h = Math.floor(d / 3600000) % 24, m = Math.floor(d / 60000) % 60;
      setCountdown(ar ? `${num(days, lang)} يوم و${num(h, lang)} ساعة و${num(m, lang)} دقيقة` : `${days}d ${h}h ${m}m`);
    };
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, [lang, ar]);

  const waHref = whatsapp ? `https://wa.me/${String(whatsapp).replace(/\D/g, "")}` : "";
  const dealIndex = 1;
  const consultIndex = slides - 1;

  // كل شريحة: اللي المالك كتبه، وإلا النص الافتراضي زي ما كان بالحرف.
  const [s0, s1, s2] = slidesText ?? [];
  const fill = (v: string | undefined, d: string) => (v ?? "").trim() || d;

  // ١) الهيرو
  const img0 = fill(s0?.img, HERO_IMG);
  const img0d = fill(s0?.img_desktop, "");
  const badge0 = fill(ar ? s0?.badge_ar : s0?.badge_en, ar ? "منتج أصلي ١٠٠٪ · سعر منافس" : "100% authentic · Fair price");
  const title0 = fill(ar ? s0?.title_ar : s0?.title_en, title);
  const text0 = fill(ar ? s0?.text_ar : s0?.text_en, text);
  const btn0 = fill(ar ? s0?.btn_ar : s0?.btn_en, tr("shop", lang));
  const href0 = fill(s0?.href, shopHref);

  // ٢) عرض الأسبوع — نسبة الخصم والعدّاد بيتحسبوا من الكتالوج لو المالك ما كتبش نص.
  const img1 = fill(s1?.img, DEAL_IMG);
  const img1d = fill(s1?.img_desktop, "");
  const badge1 = fill(ar ? s1?.badge_ar : s1?.badge_en,
    dealMaxDiscount !== null ? (ar ? "عرض الأسبوع" : "Deal of the week") : (ar ? "اختيار الأسبوع" : "Pick of the week"));
  const defTitle1 = dealMaxDiscount !== null
    ? (ar ? `خصم لحد ${num(dealMaxDiscount, lang)}٪ على منتجات مختارة` : `Up to ${dealMaxDiscount}% off selected products`)
    : (spotlight ? spotlight.name : (ar ? "تسوّق كل المنتجات" : "Shop all products"));
  const title1 = fill(ar ? s1?.title_ar : s1?.title_en, defTitle1);
  const ownText1 = (ar ? s1?.text_ar : s1?.text_en) ?? "";
  const defText1 = dealMaxDiscount !== null
    ? (ar ? "أكبر الخصومات المتاحة على الكتالوج دلوقتي، والعرض بيتجدد كل أسبوع. باقي على نهاية الأسبوع:" : "The biggest discounts in the catalog right now, renewed every week. Time left this week:")
    : (spotlight ? (ar ? `بسعر ${spotlight.price} — من غير خصومات ولا عروض وهمية.` : `${spotlight.price} — no discounts, no invented offers.`) : (ar ? "كل المنتجات بأسعارها الحقيقية." : "Every product at its real price."));
  const text1 = fill(ownText1, defText1);
  // العدّاد بيفضل ظاهر طول ما النص الافتراضي هو اللي بيتعرض.
  const showCountdown = dealMaxDiscount !== null && !ownText1.trim();
  const btn1 = fill(ar ? s1?.btn_ar : s1?.btn_en, dealMaxDiscount !== null ? (ar ? "تسوق العرض" : "Shop the deal") : (ar ? "شوف المنتج" : "See the product"));
  const href1 = fill(s1?.href, dealMaxDiscount !== null ? dealHref : (spotlight ? spotlight.href : dealHref));

  // ٣) استشارة واتساب — الزرار بيفضل أخضر واتساب طول ما اللينك واتساب.
  const img2 = fill(s2?.img, CONSULT_IMG);
  const img2d = fill(s2?.img_desktop, "");
  const badge2 = fill(ar ? s2?.badge_ar : s2?.badge_en, ar ? "محتار تبدأ منين؟" : "Not sure where to start?");
  const title2 = fill(ar ? s2?.title_ar : s2?.title_en, ar ? "استشارة مجانية حسب هدفك وميزانيتك" : "Free consultation by goal and budget");
  const text2 = fill(ar ? s2?.text_ar : s2?.text_en, ar ? "قولنا هدفك وميزانيتك، وهنرشح لك اللي ينفعك بس." : "Tell us your goal and budget, and we recommend only what helps you.");
  const btn2 = fill(ar ? s2?.btn_ar : s2?.btn_en, ar ? "كلمنا واتساب" : "Chat on WhatsApp");
  const href2 = fill(s2?.href, waHref);
  const wa2 = /wa\.me|whatsapp/i.test(href2);

  return (
    <section
      className="dd-hero"
      aria-roledescription={ar ? "سلايدر" : "carousel"}
      aria-label={ar ? "الهيرو وعرض الأسبوع والاستشارة المجانية" : "Hero, deal of the week, and free consultation"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="dd-hero-viewport">
        <div
          className="dd-hero-track"
          style={{ transform: `translateX(${sign * i * 100}%)` }}
          onTouchStart={(e) => { x0.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            const d = e.changedTouches[0].clientX - x0.current;
            if (Math.abs(d) > 40) goTo(i + (d < 0 ? 1 : -1));
          }}
        >
          <article className="dd-slide" aria-hidden={i !== 0} inert={i !== 0 ? true : undefined} aria-label={ar ? `١ من ${num(slides, lang)}: الهيرو` : `1 of ${slides}: Hero`}>
            <picture>
              {img0d && <source media="(min-width: 768px)" srcSet={img0d} />}
              <img className="dd-slide-img" src={img0} alt="" fetchPriority="high" />
            </picture>
            {/* مفيش كلام فوق الصورة: الشارة والعنوان والوصف اتشالوا بطلب المالك.
                العنوان لسه موجود كـ h1 مخفي بصريًا عشان الصفحة متبقاش من غير h1. */}
            <h1 className="dd-h1-sr">{title0}</h1>
            {/* الزراير بره جسم النص عشان تفضل في آخر الكارت هي والنص في مكانه. */}
            {/* زرار واحد بس: «كل المنتجات» اتشال لأنه كان بيروح نفس صفحة «تسوق». */}
            <div className="dd-ctas">
              <Link href={href0} className="dd-btn">{btn0}</Link>
            </div>
          </article>

          <article className="dd-slide dd-slide-banner" aria-hidden={i !== dealIndex} inert={i !== dealIndex ? true : undefined} aria-label={ar ? `٢ من ${num(slides, lang)}: ${dealMaxDiscount !== null ? "عرض الأسبوع" : "اختيار الأسبوع"}` : `2 of ${slides}: ${dealMaxDiscount !== null ? "Deal of the week" : "Pick of the week"}`}>
            <picture>
              {img1d && <source media="(min-width: 768px)" srcSet={img1d} />}
              <img className="dd-slide-img" src={img1} alt="" loading="lazy" />
            </picture>
            <div className="dd-slide-body">
              <p className="dd-eyebrow dd-eyebrow-light">{badge1}</p>
              <h2 className="dd-title">{title1}</h2>
              <p className="dd-sub">{text1}{showCountdown && <> <strong>{countdown || "…"}</strong></>}</p>
              <div className="dd-ctas"><Link href={href1} className="dd-btn">{btn1}</Link></div>
            </div>
          </article>

          <article className="dd-slide dd-slide-banner" aria-hidden={i !== consultIndex} inert={i !== consultIndex ? true : undefined} aria-label={ar ? `${num(slides, lang)} من ${num(slides, lang)}: استشارة مجانية` : `${slides} of ${slides}: Free consultation`}>
            <picture>
              {img2d && <source media="(min-width: 768px)" srcSet={img2d} />}
              <img className="dd-slide-img" src={img2} alt="" loading="lazy" />
            </picture>
            <div className="dd-slide-body">
              <p className="dd-eyebrow dd-eyebrow-light">{badge2}</p>
              <h2 className="dd-title">{title2}</h2>
              <p className="dd-sub">{text2}</p>
              {href2 && (
                <div className="dd-ctas">
                  <a href={href2} target="_blank" rel="noreferrer" className={`dd-btn${wa2 ? " dd-wa-btn" : ""}`}>{btn2}</a>
                </div>
              )}
            </div>
          </article>
        </div>
      </div>
      {slides > 1 && (
        <div className="dd-dots" aria-label={ar ? "اختيار شريحة الهيرو" : "Choose hero slide"}>
          {Array.from({ length: slides }).map((_, k) => (
            <button
              key={k}
              type="button"
              className={k === i ? "dd-dot on" : "dd-dot"}
              aria-label={k === 0 ? (ar ? "اعرض الهيرو" : "Show hero") : k === consultIndex ? (ar ? "اعرض الاستشارة المجانية" : "Show free consultation") : (ar ? "اعرض عرض الأسبوع" : "Show deal of the week")}
              aria-current={k === i ? "true" : undefined}
              onClick={() => goTo(k)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
