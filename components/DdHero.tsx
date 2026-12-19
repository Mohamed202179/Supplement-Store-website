"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { num } from "@/lib/format";
import { useTr } from "./TextProvider";
import type { Lang } from "@/lib/types";

// صور الهيرو نفس صور القالب الجديد (مستضافة عند نفس مصدرها في النسخة الجديدة).
const HERO_IMG = "https://images.pexels.com/photos/3838389/pexels-photo-3838389.jpeg?auto=compress&cs=tinysrgb&w=1600";
const DEAL_IMG = "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=1600&q=80&auto=format&fit=crop";
const CONSULT_IMG = "https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=1600&q=80&auto=format&fit=crop";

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
};

// هيرو ديلي دوز: نفس تصميم القالب الجديد — سلايدر ٣ شرائح (الهيرو، عرض الأسبوع،
// استشارة واتساب) — بمحتوى الموقع نفسه: العنوان والوصف من إعدادات المالك،
// وأكبر خصم محسوب من الكتالوج الحقيقي، ورقم واتساب من الإعدادات.
export default function DdHero({ lang, title, text, shopHref, ctaHref, ctaLabel, dealMaxDiscount, dealHref, whatsapp, spotlight }: Props) {
  const tr = useTr();
  const ar = lang === "ar";
  const slides = 3;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [countdown, setCountdown] = useState("");
  const x0 = useRef(0);
  const sign = ar ? 1 : -1;

  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => { if (!document.hidden) setI((n) => (n + 1) % slides); }, 6500);
    return () => clearInterval(id);
  }, [paused, slides]);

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

  return (
    <section
      className="dd-hero"
      aria-roledescription={ar ? "سلايدر" : "carousel"}
      aria-label={ar ? "الهيرو وعرض الأسبوع والاستشارة المجانية" : "Hero, deal of the week, and free consultation"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="dd-hero-viewport">
        <div
          className="dd-hero-track"
          style={{ transform: `translateX(${sign * i * 100}%)` }}
          onTouchStart={(e) => { x0.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            const d = e.changedTouches[0].clientX - x0.current;
            if (Math.abs(d) > 40) setI((n) => (n + (d < 0 ? 1 : -1) + slides) % slides);
          }}
        >
          <article className="dd-slide" aria-hidden={i !== 0} aria-label={ar ? `١ من ${num(slides, lang)}: الهيرو` : `1 of ${slides}: Hero`}>
            <img className="dd-slide-img" src={HERO_IMG} alt="" fetchPriority="high" />
            <div className="dd-slide-body">
              <p className="dd-eyebrow">{ar ? "منتج أصلي ١٠٠٪ · سعر منافس" : "100% authentic · Fair price"}</p>
              <h1 className="dd-title">{title}</h1>
              <p className="dd-sub">{text}</p>
              <div className="dd-ctas">
                <Link href={shopHref} className="dd-btn">{tr("shop", lang)}</Link>
                <Link href={ctaHref} className="dd-btn dd-btn-ghost">{ctaLabel}</Link>
              </div>
              <p className="dd-proof">
                <span>{ar ? "منتجات أصلية ١٠٠٪" : "100% authentic"}</span>
                <span>{ar ? "دفع عند الاستلام" : "Cash on delivery"}</span>
                <span>{ar ? "توصيل لكل المحافظات" : "Nationwide delivery"}</span>
              </p>
            </div>
          </article>

          <article className="dd-slide dd-slide-banner" aria-hidden={i !== dealIndex} aria-label={ar ? `٢ من ${num(slides, lang)}: ${dealMaxDiscount !== null ? "عرض الأسبوع" : "اختيار الأسبوع"}` : `2 of ${slides}: ${dealMaxDiscount !== null ? "Deal of the week" : "Pick of the week"}`}>
            <img className="dd-slide-img" src={DEAL_IMG} alt="" loading="lazy" />
            <div className="dd-slide-body">
              {dealMaxDiscount !== null ? (
                <>
                  <p className="dd-eyebrow dd-eyebrow-light">{ar ? "عرض الأسبوع" : "Deal of the week"}</p>
                  <h2 className="dd-title">{ar ? `خصم لحد ${num(dealMaxDiscount, lang)}٪ على منتجات مختارة` : `Up to ${dealMaxDiscount}% off selected products`}</h2>
                  <p className="dd-sub">{ar ? "أكبر الخصومات المتاحة على الكتالوج دلوقتي، والعرض بيتجدد كل أسبوع. باقي على نهاية الأسبوع:" : "The biggest discounts in the catalog right now, renewed every week. Time left this week:"} <strong>{countdown || "…"}</strong></p>
                  <div className="dd-ctas"><Link href={dealHref} className="dd-btn">{ar ? "تسوق العرض" : "Shop the deal"}</Link></div>
                </>
              ) : (
                <>
                  <p className="dd-eyebrow dd-eyebrow-light">{ar ? "اختيار الأسبوع" : "Pick of the week"}</p>
                  <h2 className="dd-title">{spotlight ? spotlight.name : (ar ? "تسوّق كل المنتجات" : "Shop all products")}</h2>
                  <p className="dd-sub">{spotlight ? (ar ? `بسعر ${spotlight.price} — من غير خصومات ولا عروض وهمية.` : `${spotlight.price} — no discounts, no invented offers.`) : (ar ? "كل المنتجات بأسعارها الحقيقية." : "Every product at its real price.")}</p>
                  <div className="dd-ctas"><Link href={spotlight ? spotlight.href : dealHref} className="dd-btn">{ar ? "شوف المنتج" : "See the product"}</Link></div>
                </>
              )}
            </div>
          </article>

          <article className="dd-slide dd-slide-banner" aria-hidden={i !== consultIndex} aria-label={ar ? `${num(slides, lang)} من ${num(slides, lang)}: استشارة مجانية` : `${slides} of ${slides}: Free consultation`}>
            <img className="dd-slide-img" src={CONSULT_IMG} alt="" loading="lazy" />
            <div className="dd-slide-body">
              <p className="dd-eyebrow dd-eyebrow-light">{ar ? "محتار تبدأ منين؟" : "Not sure where to start?"}</p>
              <h2 className="dd-title">{ar ? "استشارة مجانية حسب هدفك وميزانيتك" : "Free consultation by goal and budget"}</h2>
              <p className="dd-sub">{ar ? "قولنا هدفك وميزانيتك، وهنرشح لك اللي ينفعك بس." : "Tell us your goal and budget, and we recommend only what helps you."}</p>
              {waHref && (
                <div className="dd-ctas">
                  <a href={waHref} target="_blank" rel="noreferrer" className="dd-btn dd-wa-btn">{ar ? "كلمنا واتساب" : "Chat on WhatsApp"}</a>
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
              onClick={() => setI(k)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
