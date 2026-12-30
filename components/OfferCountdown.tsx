"use client";
// عدّاد نهاية العرض: وقت النهاية جاي من السيرفر (نهاية العرض الحقيقي من طابور العروض)،
// وبيتحسب من ساعة المتصفح كل ثانية وبيقف عند الصفر — مفيش رقم متخزّن ومفيش نص مكتوب بالإيد.
// أربع خانات (يوم / ساعة / دقيقة / ثانية) بنقطتين بينهم، وكل رقم بعرض ثابت عشان
// مكان الخانات ما يتهزش وهي بتعدّ.
// عند الصفر بنطلب من السيرفر يبني الصفحة من جديد: لو فيه عرض تالي في الطابور بيبدأ
// في نفس اللحظة فالشريحة بتقلب عليه، ولو مفيش عرض شريحة «عرض الأسبوع» بتختفي خالص.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Lang } from "@/lib/types";

const LABELS: Record<Lang, [string, string, string, string]> = {
  ar: ["يوم", "ساعة", "دقيقة", "ثانية"],
  en: ["days", "hours", "mins", "secs"],
};

export default function OfferCountdown({ endsAt, lang, className }: { endsAt: string; lang: Lang; className?: string }) {
  const end = Date.parse(endsAt);
  const router = useRouter();
  const [left, setLeft] = useState<number | null>(null);
  const done = useRef(false);
  const retries = useRef<number[]>([]);

  useEffect(() => {
    // عرض جديد بوقت نهاية مختلف بعد تحديث الصفحة: علم «خلص» بتاع العرض
    // السابق ما يمنعش تحديث نهاية العرض الجديد.
    done.current = false;
    if (!Number.isFinite(end)) return;
    const tick = () => {
      const ms = end - Date.now();
      setLeft(Math.max(0, ms));
      // عند الصفر بنطلب من السيرفر يبني الصفحة من جديد. العرض اللي بعده بيبدأ في نفس
      // اللحظة، بس صفحة السيرفر ممكن تكون متخزّنة دقايق — فبنعيد الطلب كام مرة قصيرة
      // ورا بعض بدل ما الشريحة تفضل واقفة على صفر.
      if (ms <= 0 && !done.current) {
        done.current = true;
        router.refresh();
        retries.current = [5000, 15000, 40000].map((d) => window.setTimeout(() => { if (!document.hidden) router.refresh(); }, d));
      }
    };
    tick();
    // التبويب المخفي ما يعدّش كل ثانية على الفاضي: المؤقّت بيقف خالص
    // طول ما الصفحة مش باينة، وأول ما ترجع بنحسب فورًا من ساعة
    // المتصفح فالرقم يبقى صح في نفس اللحظة (ولو العرض خلص وهي مخفية،
    // tick الرجوع هو اللي بيطلب تحديث الصفحة).
    let id: ReturnType<typeof setInterval> | null = null;
    const start = () => { if (id === null && !document.hidden) id = setInterval(tick, 1000); };
    const stop = () => { if (id !== null) { clearInterval(id); id = null; } };
    const onVisibility = () => { if (document.hidden) stop(); else { tick(); start(); } };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => { stop(); document.removeEventListener("visibilitychange", onVisibility); retries.current.forEach((t) => clearTimeout(t)); retries.current = []; };
  }, [end, router]);

  const endText = useMemo(() => Number.isFinite(end) ? new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
    timeZone: "Africa/Cairo", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit",
  }).format(new Date(end)) : "", [end, lang]);
  // مساحة محجوزة بارتفاع العدّاد فالشريحة ما تقفزش بعد الـhydration.
  if (!Number.isFinite(end) || left === null) return <span className={className} style={{ display: "block", minHeight: 54 }} aria-hidden="true" />;

  const units = [
    Math.floor(left / 86400000),
    Math.floor(left / 3600000) % 24,
    Math.floor(left / 60000) % 60,
    Math.floor(left / 1000) % 60,
  ];
  // العدّاد بأرقام لاتينية في اللغتين (قرار المالك) — أوضح من العربي-هندي جنب النقطتين.
  // باقي الصفحة العربية بيفضل بأرقام عربي-هندية زي ما هو.
  const two = (n: number) => String(n).padStart(2, "0");

  return (
    <>
    <span className="sr-only">{lang === "ar" ? `العرض ينتهي ${endText} بتوقيت القاهرة` : `Offer ends ${endText} Cairo time`}</span>
    <span className={className ? `dd-cd ${className}` : "dd-cd"} aria-hidden="true">
      {units.map((v, k) => (
        <Fragment key={k}>
          {k > 0 && <span className="dd-cd-s">:</span>}
          <span className="dd-cd-u">
            <b className="dd-cd-n">{two(v)}</b>
            <i className="dd-cd-l">{LABELS[lang][k]}</i>
          </span>
        </Fragment>
      ))}
    </span>
    </>
  );
}
