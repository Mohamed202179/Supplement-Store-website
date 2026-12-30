"use client";
import IntentLink from "./IntentLink";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { money, num } from "@/lib/format";
import { useTr } from "./TextProvider";
import type { Lang } from "@/lib/types";
import { DD_SLIDE_IMAGES, type DdSlideText } from "@/lib/ddSlides";
import { heroSrcSet } from "@/lib/images";
import OfferCountdown from "./OfferCountdown";
import VariantImg from "./VariantImg";
import { safeHref } from "@/lib/links";

// صور الهيرو الافتراضية: نفس صور القالب. أي شريحة المالك رفع لها صورة بتاخد صورته.
const [HERO_IMG, DEAL_IMG] = DD_SLIDE_IMAGES;

// العرض الشغال اللي جاي من جدول العروض (منتج + سعر بعد الخصم + وقت النهاية).
// النسبة محسوبة من السعرين، مش مكتوبة بالإيد.
export type HeroOffer = {
  name: { ar: string; en: string };
  slug: string;
  image: string;
  basePrice: number;
  salePrice: number;
  percent: number;
  // null = عرض من غير تاريخ نهاية: الشريحة بتظهر من غير عدّاد.
  endsAt: string | null;
};

type Props = {
  lang: Lang;
  title: string;
  text: string;
  shopHref: string;
  ctaHref: string;
  ctaLabel: string;
  dealMaxDiscount: number | null;
  dealHref: string;
  // العروض الشغالة دلوقتي (واحد أو أكتر). مفيش عرض = مفيش شريحة عرض خالص.
  offers: HeroOffer[];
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
export default function DdHero({ lang, title, text, shopHref, dealMaxDiscount, dealHref, offers, whatsapp, spotlight, slides: slidesText }: Props) {
  const router = useRouter();
  const tr = useTr();
  const heroRef = useRef<HTMLElement>(null);
  const dealRef = useRef<HTMLElement | null>(null);
  const frozenDealSlug = useRef<string | null>(null);
  // React 18 ما بيكتبش inert في DOM من JSX هنا، فالشرائح المخفية كانت
  // روابطها قابلة لتركيز الكيبورد وهي aria-hidden. بنكتبه على العنصر
  // نفسه بـref callback.
  const inertRef = (cond: boolean) => (el: HTMLElement | null) => { if (el) (el as HTMLElement & { inert: boolean }).inert = cond; };
  const ar = lang === "ar";
  // شكلين للعرض المتعدد (تجربة للمالك، بتتغيّر من NEXT_PUBLIC_DD_DEAL_ROTATION):
  //   slides = شريحة لكل عرض والنقط بتزيد معاهم
  //   swap   = شريحة واحدة بتبدّل المنتج والسعر والعدّاد جواها
  // في الحالتين الشريحة بتخرج من الدوران لوحدها لما عرض المنتج يخلص.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    // فحص انتهاء العروض بس — العدّاد نفسه مكون منفصل بيعد كل ثانية،
    // فمفيش داعي نعيد رندر الهيرو كله كل ثانية طول ما الصفحة مفتوحة.
    // والتبويب المخفي ما يفحصش أصلًا: المؤقّت بيقف، وأول ما الصفحة
    // ترجع بنفحص فورًا فالعرض المنتهي يخرج من الدوران في نفس اللحظة.
    let t: ReturnType<typeof setInterval> | null = null;
    const start = () => { if (t === null && !document.hidden) t = setInterval(() => setNow(Date.now()), 30000); };
    const stop = () => { if (t !== null) { clearInterval(t); t = null; } };
    const onVisibility = () => { if (document.hidden) stop(); else { setNow(Date.now()); start(); } };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => { stop(); document.removeEventListener("visibilitychange", onVisibility); };
  }, []);
  const live = offers.filter((o) => !o.endsAt || Date.parse(o.endsAt) > now);
  const [swapIdx, setSwapIdx] = useState(0);
  // المنتج جوه شريحة العرض بيتبدّل كل ثانيتين (قرار المالك 2026-12-28،
  // كان ٣ ثواني)،
  // بس التبديل بيبدأ من أول ما الشريحة تظهر وبيبدأ دايمًا من أكبر خصم،
  // مش من تحميل الصفحة — قبل كده كل تحديث كان بيوري منتج مختلف حسب
  // الوقت اللي عدى قبل ما الشريحة توصل، فالعرض كان بيبان عشوائي.
  // ولو المؤشر أو تركيز الكيبورد أو لمسة جوه كارت العرض التبديل بيقف، عشان
  // المنتج ما يتبدلش بين ما العميل قراه وداس عليه. ده إيقاف لتبديل
  // المنتج بس، مش لحركة الشرائح نفسها.
  // مصادر الإيقاف منفصلة (مؤشر/تركيز/لمس) عشان رفع الصباع ما يلغي
  // إيقاف المؤشر اللي لسه جوه الكارت، والعكس.
  const [dealHoldSrc, setDealHoldSrc] = useState({ hover: false, focus: false, touch: false });
  const dealHold = dealHoldSrc.hover || dealHoldSrc.focus || dealHoldSrc.touch;
  const setDealHold = (src: "hover" | "focus" | "touch", v: boolean) =>
    setDealHoldSrc((s) => (s[src] === v ? s : { ...s, [src]: v }));
  // علم ضغط فوري (ref مش state): state الإيقاف بيطبق بعد إعادة الرندر،
  // فدقّة تبديل ممكن تعدّي بين لمسة العميل والضغطة فيتبدل المعروض تحت
  // صباعه ويوصل لمنتج غير اللي شافه (اتكرر حيًا مرتين). المؤقّت بيقرا
  // العلم ده لحظة التبديل نفسه. التحرير بعد رفع الصباع بمهلة قصيرة
  // تغطي وصول الـclick، ولو الرفع حصل بره الكارت شبكة أمان النافذة
  // بتحرره فالدوران ما يلزقش واقف.
  const dealPointerRef = useRef(false);
  const dealPointerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressDeal = () => {
    if (dealPointerTimer.current) clearTimeout(dealPointerTimer.current);
    dealPointerRef.current = true;
  };
  const releaseDeal = () => {
    if (dealPointerTimer.current) clearTimeout(dealPointerTimer.current);
    dealPointerTimer.current = setTimeout(() => { dealPointerRef.current = false; }, 350);
  };
  useEffect(() => {
    const release = () => { if (dealPointerRef.current) releaseDeal(); };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("touchend", release);
    window.addEventListener("touchcancel", release);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("touchend", release);
      window.removeEventListener("touchcancel", release);
      if (dealPointerTimer.current) clearTimeout(dealPointerTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // شريحة عرض واحدة بس، جواها بيتبدّل المنتج والسعر والنسبة والعدّاد كل ثانيتين.
  const dealSlides: HeroOffer[] = live.length ? [live[swapIdx % live.length]] : [];
  const slides = 1 + dealSlides.length + 1;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  // مدة الوقفة على كل شريحة: شريحة العرض بتستنى حوالي ٣٠ ثانية قبل ما البانر
  // ينتقل للي بعدها، وباقي الشرائح زي ما هي (٦٫٥ ثانية).
  const SLIDE_MS = 6500;
  const DEAL_HOLD_MS = 30000;
  // معاد الشريحة الجاية. اللمس المتكرر ما يصفّرش العد من الأول كل مرة
  // (تسجيل المالك 2026-12-26: سحبات ورا بعض والبانر ما اتحركش خالص —
  // كل لمسة كانت بتعيد تشغيل مؤقت ٦٫٥ ثانية من الصفر).
  const deadlineRef = useRef(0);
  const [snap, setSnap] = useState(false);
  // صورة الديسكتوب لو فشلت، بنشيل <source> فصورة الموبايل السليمة تظهر.
  const [desktopImgFailed, setDesktopImgFailed] = useState(false);
  const visual = i % slides;
  const onDealSlide = visual === 1 && dealSlides.length > 0;
  useEffect(() => {
    // الخروج من شريحة العرض بيصفّر المنتج والإيقاف معًا: لمسة موبايل ممكن
    // تولّد mouseenter وهمي من غير mouseleave، فالإيقاف كان ممكن يلزق
    // والتبديل يقف للأبد في الزيارة الجاية للشريحة.
    if (!onDealSlide) { setSwapIdx(0); setDealHoldSrc({ hover: false, focus: false, touch: false }); dealPointerRef.current = false; return; }
    if (live.length < 2 || dealHold) return;
    // التبديل بيقف خالص والتبويب مخفي، وبيكمل من نفس المنتج أول ما
    // الصفحة ترجع — المعروض ما يتغيرش والعميل مش شايفه.
    let t: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (t !== null || document.hidden) return;
      t = setInterval(() => {
        // صباع/ماوس ضاغط على الكارت دلوقتي: المعروض ما يتبدلش تحت الضغطة.
        if (dealPointerRef.current) return;
        // مؤشر ثابت أصلًا فوق مكان الشريحة ما بيولّدش mouseenter لما
        // الشريحة توصل تحته، فبنقرا hover/focus الفعلي لحظة التبديل.
        const el = dealRef.current;
        if (el && (el.matches(":hover") || el.contains(document.activeElement))) return;
        setSwapIdx((n) => (n + 1) % live.length);
      }, 2000);
    };
    const stop = () => { if (t !== null) { clearInterval(t); t = null; } };
    const onVisibility = () => { if (document.hidden) stop(); else start(); };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => { stop(); document.removeEventListener("visibilitychange", onVisibility); };
  }, [onDealSlide, live.length, dealHold]);
  // انتهاء عرض قبل المعروض كان بيزيح الفهرس فيقفز المعروض لمنتج تاني
  // من غير ما دوره ييجي. بنثبّت على نفس slug لو لسه عايش.
  const prevLiveKey = useRef("");
  const prevSwapIdx = useRef(0);
  const displayedDealSlug = useRef<string | null>(null);
  useEffect(() => {
    const key = live.map((o) => o.slug).join("|");
    const displayed = live.length ? live[swapIdx % live.length]?.slug : undefined;
    if (prevLiveKey.current && prevLiveKey.current !== key && prevSwapIdx.current === swapIdx && displayedDealSlug.current && live.length) {
      const idx = live.findIndex((o) => o.slug === displayedDealSlug.current);
      if (idx >= 0 && idx !== swapIdx % live.length) {
        prevLiveKey.current = key; prevSwapIdx.current = idx;
        setSwapIdx(idx);
        return;
      }
    }
    prevLiveKey.current = key; prevSwapIdx.current = swapIdx;
    if (displayed) displayedDealSlug.current = displayed;
  }, [live, swapIdx]);
  // التركيز جوه شريحة خرجت من العرض (autoplay) ما يفضلش عالق بره الشاشة:
  // بيتنقل لنقطة الشريحة الحالية. ده مش إيقاف autoplay ولا hover-pause.
  useEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    const slide = active?.closest?.(".dd-slide");
    if (slide && slide.getAttribute("aria-hidden") === "true") {
      const dot = heroRef.current?.querySelectorAll<HTMLElement>(".dd-dot")[visual];
      dot?.focus({ preventScroll: true });
    }
  }, [visual]);
  // المؤشر بيتقرا جوه المؤقت عشان الوقفة تتحسب على الشريحة اللي هتيجي.
  const iRef = useRef(0);
  iRef.current = i;
  // الرجوع من الشريحة التالتة للأولى بيعدّي على نسخة من الأولى في آخر التراك
  // (i = slides) وبعدين يرجع للأصلية من غير حركة، فمفيش لفّة عكسية تعدّي
  // على الشريحة التانية بسرعة زي ما كان بيحصل.
  const isDealSlide = (n: number) => n >= 1 && n <= dealSlides.length;
  const holdFor = (n: number) => (isDealSlide(n) ? DEAL_HOLD_MS : SLIDE_MS);
  // ضغطة نقطة أثناء انتقال لفة النسخة بتتخزن وتتنفذ بعد الرجوع للأصلية،
  // بدل ما تضيع والعميل يدوس مرتين.
  const pendingRef = useRef<number | null>(null);
  const goTo = (n: number) => {
    const target = ((n % slides) + slides) % slides;
    if (i >= slides) { pendingRef.current = target; return; }
    setI(i === slides - 1 && target === 0 ? slides : target);
    deadlineRef.current = Date.now() + holdFor(target);
  };
  const resetClone = () => {
    setSnap(true);
    setI(0);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setSnap(false);
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending !== null && pending !== 0) {
        setI(pending);
        deadlineRef.current = Date.now() + holdFor(pending);
      }
    }));
  };
  useEffect(() => {
    if (i !== slides) return;
    const t = setTimeout(resetClone, 900);
    return () => clearTimeout(t);
  }, [i, slides]);
  const sign = ar ? 1 : -1;
  // السحب بالإيد/الماوس: البانر بيتبع الصباع أثناء السحب وبعدين يثبت على
  // أقرب شريحة. الاتجاه معكوس بين العربي والإنجليزي لأن ترتيب الشرائح
  // نفسه معكوس: في الإنجليزي الشريحة الجاية على اليمين فالسحب لليسار
  // يجيبها، وفي العربي الجاية على الشمال فالسحب لليمين هو اللي يجيبها.
  // (قبل كده السحب لليسار كان «التالي» في اللغتين، ففي العربي الحركة
  // كانت عكس اتجاه الصباع.)
  // السحب بيكتب transform على التراك مباشرة (ref) بدل setState مع كل
  // حركة صباع تعيد رندر الهيرو كله. الحالة بتتثبت مرة عند الرفع بنفس
  // العتبات والقيم حرفيًا.
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: number; x: number; y: number; moved: boolean; lastDx: number } | null>(null);
  const suppressClick = useRef(false);
  // التشغيل التلقائي بيقف بس أثناء سحب شغال فعلًا. الهوفر والتركيز
  // اتشالوا كأسباب إيقاف (2026-12-26): على الديسكتوب المؤشر بيبقى فوق
  // البانر طول ما العميل بيتفرج أو بعد دوسة نقطة/سحبة، فالبانر كان
  // بيبان ثابت ومش بيتحرك خالص، وعلى الموبايل اللمسة بتولّد mouseenter
  // وهمي من غير mouseleave وراه فالإيقاف كان بيلزق.
  const syncPaused = () => setPaused(!!dragRef.current);
  // clientX ممكن يبقى null لو النهاية ضاعت (pointercancel على آيفون،
  // أو pointerup ما وصلش للبانر). ساعتها القرار من آخر مسافة سحب
  // اتقاست فعلًا، مش إلغاء أعمى يرجّع البانر مكانه مهما سحب العميل —
  // ده بالظبط اللي في تسجيل المالك: سحبة كاملة والبانر يرجع مكانه.
  // forceSnap للنهايات اللي مش سحب أصلًا (إخفاء الصفحة/تبديل تطبيق).
  const applyDrag = (px: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.style.transition = px === 0 ? "" : "none";
    el.style.transform = `translateX(calc(${sign * i * 100}% + ${px}px))`;
  };
  const endDrag = (clientX: number | null, forceSnap = false) => {
    const d0 = dragRef.current;
    dragRef.current = null;
    applyDrag(0);
    syncPaused();
    if (!d0) return;
    // لو معاد الشريحة الجاية عدى أثناء اللمس، تتحرك بعد مهلة قصيرة
    // من رفع الصباع بدل ما العد يبدأ من الأول.
    if (deadlineRef.current && deadlineRef.current < Date.now() + 1200) deadlineRef.current = Date.now() + 1200;
    if (forceSnap) return;
    const d = clientX === null ? d0.lastDx : clientX - d0.x;
    if (d0.moved) suppressClick.current = true;
    if (Math.abs(d) > 40) {
      const step = d * sign > 0 ? 1 : -1;
      // السحب للي قبل الأولى ما يلفش لآخر شريحة بحركة عكسية طويلة؛
      // يرجع مكانه بالمقاومة، واللف للأمام من الأخيرة سلس بالنسخة.
      if (!(visual === 0 && step < 0)) goTo(visual + step);
    }
  };

  // شبكة أمان: لو السحبة انتهت بره البانر أو الصفحة فقدت التركيز
  // (دوسة لينك واتساب ورجوع مثلًا) من غير ما يوصل pointerup للتراك،
  // السحب ما يفضلش لازق والتشغيل التلقائي ما يقفش للأبد.
  const endDragRef = useRef(endDrag);
  endDragRef.current = endDrag;
  useEffect(() => {
    const release = () => { if (dragRef.current) endDragRef.current(null); };
    const snap = () => { if (dragRef.current) endDragRef.current(null, true); };
    const onVisibility = () => { if (document.hidden) snap(); };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", snap);
    // على الموبايل تبديل التطبيق أو مكالمة أثناء اللمس ممكن يضيّع
    // pointerup خالص، وblur مش دايمًا بيحصل — visibilitychange وpageshow
    // (رجوع من كاش الرجوع bfcache) هما اللي بيوصلوا فعلًا.
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", snap);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", snap);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", snap);
    };
  }, []);

  // شبكة أمان أخيرة: أي إيقاف (سحب علق من غير نهاية) بيتلغي لوحده بعد
  // ١٢ ثانية، فالبانر عمره ما يفضل ثابت للأبد مهما حصل على الجهاز.
  useEffect(() => {
    if (!paused) return;
    const t = setTimeout(() => { if (dragRef.current) endDragRef.current(null, true); else setPaused(false); }, 12000);
    return () => clearTimeout(t);
  }, [paused]);

  useEffect(() => {
    // التشغيل التلقائي مش مربوط بتقليل حركة الجهاز (قرار المالك
    // 2026-12-26: البانرات لازم تتحرك على الموبايل؛ جهاز مفعّل
    // «تقليل الحركة/إزالة الرسوم المتحركة» كان بيجمّدها تمامًا).
    if (!deadlineRef.current) deadlineRef.current = Date.now() + holdFor(iRef.current);
    // المؤقّت نفسه بيقف والتبويب مخفي بدل ما يصحى ٤ مرات في الثانية
    // على الفاضي. عند الرجوع المعاد بيتمد ١٫٥ ثانية على الأقل زي ما
    // كان بيحصل، فالشريحة ما تقلبش في وش العميل أول ما يرجع.
    let id: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (id !== null || document.hidden) return;
      id = setInterval(() => {
        if (paused) return;
        if (Date.now() >= deadlineRef.current) {
          const next = iRef.current >= slides ? 0 : iRef.current + 1;
          deadlineRef.current = Date.now() + holdFor(next);
          setI(next);
        }
      }, 250);
    };
    const stop = () => { if (id !== null) { clearInterval(id); id = null; } };
    const onVisibility = () => {
      if (document.hidden) stop();
      else { deadlineRef.current = Math.max(deadlineRef.current, Date.now() + 1500); start(); }
    };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => { stop(); document.removeEventListener("visibilitychange", onVisibility); };
  }, [paused, slides]);

  const waHref = whatsapp ? `https://wa.me/${String(whatsapp).replace(/\D/g, "")}` : "";
  const dealIndex = 1;
  const consultIndex = slides - 1;
  // لو الشريحة الحالية اختفت (عرض خلص) بنرجع لأول شريحة.
  useEffect(() => {
    // شريحة اختفت (عرض خلص) أو لفة النسخة: بنرجع للأولى أو للهدف المخزن.
    if (i > slides) { pendingRef.current = null; setI(0); }
  }, [slides, i]);

  // كل شريحة: اللي المالك كتبه، وإلا النص الافتراضي زي ما كان بالحرف.
  const [s0, s1, s2] = slidesText ?? [];
  const fill = (v: string | undefined, d: string) => (v ?? "").trim() || d;
  // رابط شريحة محفوظ في الأدمن بيعدي على نفس تنقية روابط الهيدر/الفوتر،
  // والمرفوض بيرجع للافتراضي بدل ما يطلع للعميل زي ما هو.
  const safeOr = (v: string | undefined, d: string) => {
    const raw = (v ?? "").trim();
    if (!raw) return d;
    const s = safeHref(raw);
    return s === "/" && raw !== "/" ? d : s;
  };

  // ١) الهيرو
  const img0 = fill(s0?.img, HERO_IMG);
  const img0d = fill(s0?.img_desktop, "");
  const badge0 = fill(ar ? s0?.badge_ar : s0?.badge_en, ar ? "منتج أصلي ١٠٠٪ · سعر منافس" : "100% authentic · Fair price");
  const title0 = fill(ar ? s0?.title_ar : s0?.title_en, title);
  const text0 = fill(ar ? s0?.text_ar : s0?.text_en, text);
  const btn0 = fill(ar ? s0?.btn_ar : s0?.btn_en, tr("shop", lang));
  const href0 = safeOr(s0?.href, shopHref);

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
  const href1 = safeOr(s1?.href, dealMaxDiscount !== null ? dealHref : (spotlight ? spotlight.href : dealHref));

  // ٣) استشارة واتساب — اتجاه «اختر هدفك» (اختيار المالك 2026-12-26):
  // العرض نفسه اختيار، العميل يدوس على هدفه وكل اختيار يفتح واتساب
  // برسالة جاهزة بهدفه، وتحت زرار واتساب مباشر للي مش عايز يختار.
  // نصوص الأدمن لسه بتكسب لو المالك كتبها، والافتراضي هو كلام الاتجاه.
  const badge2 = fill(ar ? s2?.badge_ar : s2?.badge_en, ar ? "استشارة مجانية حسب هدفك وميزانيتك" : "Free consultation by goal and budget");
  const title2 = fill(ar ? s2?.title_ar : s2?.title_en, ar ? "هدفك إيه؟ دوس عليه وكلمنا" : "What's your goal? Tap it");
  const text2 = fill(ar ? s2?.text_ar : s2?.text_en, ar ? "اختار أقرب هدف ليك، وهنبدأ معاك من هناك على واتساب." : "Pick the goal closest to you, and we start from there on WhatsApp.");
  const btn2 = fill(ar ? s2?.btn_ar : s2?.btn_en, ar ? "أو كلمنا واتساب على طول" : "Or chat on WhatsApp");
  const href2 = safeOr(s2?.href, waHref);
  const wa2 = /wa\.me|whatsapp/i.test(href2);
  // لينك الهدف: نفس رقم/لينك واتساب الشريحة، والرسالة الجاهزة بتتضاف عليه.
  // لو لينك الأدمن مش واتساب أصلًا، الأهداف بتروح لرقم واتساب الإعدادات.
  const waBase = (wa2 ? href2 : waHref).split("?")[0];
  const goalHref = (msg: string) => (waBase ? `${waBase}?text=${encodeURIComponent(msg)}` : "");
  const goals = [
    {
      key: "muscle",
      label: ar ? "أزود عضل" : "Build muscle",
      hint: ar ? "بروتين وكرياتين وسعرات" : "Protein, creatine & calories",
      msg: ar ? "أهلاً ديلي دوز، عايز استشارة مجانية وهدفي أزود عضل." : "Hi Daily Dose, I'd like a free consultation — my goal is to build muscle.",
      icon: (<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11" /></svg>),
    },
    {
      key: "fat",
      label: ar ? "أخس دهون" : "Lose fat",
      hint: ar ? "حرق وتحكم في الشهية" : "Fat burn & appetite control",
      msg: ar ? "أهلاً ديلي دوز، عايز استشارة مجانية وهدفي أخس دهون." : "Hi Daily Dose, I'd like a free consultation — my goal is to lose fat.",
      icon: (<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" fill="#2A28A0" stroke="none" /></svg>),
    },
    {
      key: "energy",
      label: ar ? "طاقة وأداء" : "Energy",
      hint: ar ? "تركيز وقوة في التمرين" : "Focus & performance",
      msg: ar ? "أهلاً ديلي دوز، عايز استشارة مجانية وهدفي طاقة وأداء." : "Hi Daily Dose, I'd like a free consultation — my goal is energy and performance.",
      icon: (<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2z" /></svg>),
    },
  ];

  return (
    <section
      ref={heroRef}
      className="dd-hero"
      aria-roledescription={ar ? "سلايدر" : "carousel"}
      aria-label={ar ? "الهيرو وعرض الأسبوع والاستشارة المجانية" : "Hero, deal of the week, and free consultation"}
    >
      {/* معالجات السحب على الإطار الثابت مش على التراك المتحرك: التراك
          بيتحرك تحت الصباع والشرائح اللي جنب الحالية inert، فعلى آيفون
          pointerleave كان بيولّع في نص السحبة ويلغيها ويرجّع البانر
          مكانه (تسجيل المالك 2026-12-26). الإطار ما بيتحركش، ومفيش
          pointerleave أصلًا — النهاية pointerup/cancel أو شبكة الأمان. */}
      <div
        className="dd-hero-viewport"
          onPointerDown={(e) => {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            // صباع تاني أثناء سحبة شغالة ما يخطفش السحبة لمكانه.
            if (dragRef.current) return;
            // علم كتم ضغطة السحبة اللي فاتت ممكن يفضل عالق لو انتهت
            // بـpointercancel من غير click وراها، فيبلع أول دوسة حقيقية.
            suppressClick.current = false;
            dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, lastDx: 0 };
            syncPaused();
          }}
          onPointerMove={(e) => {
            const d0 = dragRef.current;
            if (!d0 || d0.id !== e.pointerId) return;
            const dx = e.clientX - d0.x;
            d0.lastDx = dx;
            if (Math.abs(dx) > 8 && !d0.moved) {
              d0.moved = true;
              // بعد ما يبقى سحب فعلي نمسك المؤشر عشان السحبة ما تفلتش
              // لو خرج بره البانر، والدوسة العادية على الزراير ما تتأثرش.
              try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* تجاهل */ }
            }
            // مقاومة عند أول شريحة لما السحب رايح للي قبلها (مفيش قبلها).
            const resist = visual === 0 && dx * sign < 0;
            applyDrag(resist ? dx * 0.35 : dx);
          }}
          onPointerUp={(e) => { if (dragRef.current?.id === e.pointerId) endDrag(e.clientX); }}
          onPointerCancel={(e) => { if (dragRef.current?.id === e.pointerId) endDrag(null); }}
          onClickCapture={(e) => {
            if (suppressClick.current) {
              suppressClick.current = false;
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onDragStart={(e) => e.preventDefault()}
      >
        <div
          ref={trackRef}
          className="dd-hero-track"
          style={{
            transform: `translateX(calc(${sign * i * 100}% + 0px))`,
            transition: snap ? "none" : undefined,
          }}
          onTransitionEnd={() => { if (i === slides) resetClone(); }}
        >
          <article ref={inertRef(visual !== 0)} className="dd-slide" aria-hidden={visual !== 0} aria-label={ar ? `١ من ${num(slides, lang)}: الهيرو` : `1 of ${slides}: Hero`}>
            <picture>
              {img0d && !desktopImgFailed && <source media="(min-width: 768px)" srcSet={heroSrcSet(img0d) ?? img0d} sizes="100vw" />}
              {/* الهيرو كان بيطلب الأصل الخام (253KB) رغم إن نسختيه w600/w1200
                  موجودتين على التخزين؛ VariantImg بيختار على قد الشاشة وبيرجع
                  للأصل في صمت لو نسخة ناقصة. */}
              <VariantImg key={desktopImgFailed ? "m" : "d"} src={img0} size="hero" sizes="100vw" priority className="dd-slide-img" onFinalError={() => setDesktopImgFailed(true)} />
            </picture>
            {/* مفيش كلام فوق الصورة: الشارة والعنوان والوصف اتشالوا بطلب المالك.
                العنوان لسه موجود كـ h1 مخفي بصريًا عشان الصفحة متبقاش من غير h1. */}
            <h1 className="dd-h1-sr">{title0}</h1>
            {/* الزراير بره جسم النص عشان تفضل في آخر الكارت هي والنص في مكانه. */}
            {/* زرار واحد بس: «كل المنتجات» اتشال لأنه كان بيروح نفس صفحة «تسوق». */}
            <div className="dd-ctas">
              <IntentLink prefetch={false} href={href0} className="dd-btn">{btn0}</IntentLink>
            </div>
          </article>

          {dealSlides.map((o, k) => (
            // كل عرض شغال: منتج واحد بسعره بعد الخصم والعدّاد على وقت نهايته.
            <article key={o.slug} ref={(el) => { dealRef.current = el; inertRef(visual !== dealIndex + k)(el); }} className="dd-slide dd-slide-deal" aria-hidden={visual !== dealIndex + k} aria-label={ar ? `شريحة ${num(k + 2, lang)} من ${num(slides, lang)}: عرض الأسبوع` : `${k + 2} of ${slides}: Deal of the week`}
              onMouseEnter={() => setDealHold("hover", true)} onMouseLeave={() => setDealHold("hover", false)}
              onFocus={() => setDealHold("focus", true)}
              onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDealHold("focus", false); }}
              onPointerDown={(e) => { pressDeal(); if (e.pointerType !== "mouse") setDealHold("touch", true); }}
              onTouchStart={() => { pressDeal(); setDealHold("touch", true); }}
              onPointerUp={(e) => { releaseDeal(); if (e.pointerType !== "mouse") setDealHold("touch", false); }}
              onTouchEnd={() => { releaseDeal(); setDealHold("touch", false); }}
              onPointerCancel={() => { releaseDeal(); setDealHold("touch", false); }}>
              <div className="dd-deal-card">
                {/* الشريط المايل في الركن: النسبة محسوبة من السعرين، مش مكتوبة. */}
                <span className="dd-deal-ribbon">
                  {ar ? `خصم ${num(o.percent, lang)}٪` : `${o.percent}% off`}
                </span>
                {o.image ? (
                  <div className="dd-deal-shot">{/* أول عرض بس eager، الباقي lazy ما يزاحمش صورة الهيرو */}<VariantImg src={o.image} size="card" eager={k === 0} sizes="33vw" alt={ar ? o.name.ar : o.name.en} /></div>
                ) : null}
                <div className="dd-deal-body">
                  {/* الشارة نص من غير مستطيل، والعدّاد تحتها على طول: أربع خانات بنقطتين. */}
                  <div className="dd-deal-head">
                    <span className="dd-deal-pill"><i className="dd-deal-dot" />{badge1}</span>
                    {o.endsAt ? <OfferCountdown endsAt={o.endsAt} lang={lang} className="dd-deal-timer" /> : null}
                  </div>
                  <h2 className="dd-deal-name">{ar ? o.name.ar : o.name.en}</h2>
                  <div className="dd-deal-prices">
                    <span className="dd-deal-new">{money(o.salePrice, lang)}</span>
                    <s className="dd-deal-old">{money(o.basePrice, lang)}</s>
                  </div>
                  <span className="dd-deal-rule" />
                  <div className="dd-deal-foot">
                    <IntentLink prefetch={false} href={`/${lang}/products/${o.slug}`} className="dd-btn dd-deal-cta"
                      onPointerDown={() => { pressDeal(); frozenDealSlug.current = o.slug; }}
                      onTouchStart={() => { pressDeal(); frozenDealSlug.current = o.slug; }}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") frozenDealSlug.current = o.slug; }}
                      onClick={(e) => {
                        const frozen = frozenDealSlug.current;
                        frozenDealSlug.current = null;
                        if (frozen && frozen !== o.slug) { e.preventDefault(); router.push(`/${lang}/products/${frozen}`); }
                      }}>{btn1}</IntentLink>
                    <span className="dd-deal-sub">{tr("trust2", lang)}</span>
                  </div>
                </div>
              </div>
            </article>
          ))}

          <article ref={inertRef(visual !== consultIndex)} className="dd-slide dd-slide-pick" aria-hidden={visual !== consultIndex} aria-label={ar ? `${num(slides, lang)} من ${num(slides, lang)}: استشارة مجانية — اختر هدفك` : `${slides} of ${slides}: Free consultation — pick your goal`}>
            <div className="dd-pick-body">
              <p className="dd-pick-eyebrow">{badge2}</p>
              <h2 className="dd-pick-title">{title2}</h2>
              <p className="dd-pick-sub">{text2}</p>
              <div className="dd-pick-tiles">
                {goals.map((g, k) => {
                  const href = goalHref(g.msg);
                  const inner = (<>{g.icon}<b>{g.label}</b><small>{g.hint}</small></>);
                  return href ? (
                    <a key={g.key} href={href} target="_blank" rel="noreferrer" className={`dd-pick-tile${k === 0 ? " hot" : ""}`}
                      aria-label={ar ? `${g.label} — استشارة مجانية على واتساب` : `${g.label} — free consultation on WhatsApp`}>{inner}</a>
                  ) : (
                    <span key={g.key} className={`dd-pick-tile${k === 0 ? " hot" : ""}`}>{inner}</span>
                  );
                })}
              </div>
              {href2 && (
                <div className="dd-pick-cta">
                  <a href={href2} target="_blank" rel="noreferrer" className={`dd-btn dd-pick-wa${wa2 ? " dd-wa-btn" : ""}`}>
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="dd-pick-wa-ico"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413" /></svg>
                    {btn2}
                  </a>
                  <small>{ar ? "من غير التزام بالشراء" : "No obligation to buy"}</small>
                </div>
              )}
            </div>
          </article>
          <article ref={inertRef(true)} className="dd-slide" aria-hidden="true">
            <picture>
              {img0d && !desktopImgFailed && <source media="(min-width: 768px)" srcSet={heroSrcSet(img0d) ?? img0d} sizes="100vw" />}
              <VariantImg key={desktopImgFailed ? "m" : "d"} src={img0} size="hero" sizes="100vw" className="dd-slide-img" onFinalError={() => setDesktopImgFailed(true)} />
            </picture>
            <div className="dd-ctas">
              <IntentLink prefetch={false} href={href0} className="dd-btn" tabIndex={-1}>{btn0}</IntentLink>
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
              className={k === visual ? "dd-dot on" : "dd-dot"}
              aria-label={k === 0 ? (ar ? "اعرض الهيرو" : "Show hero") : k === consultIndex ? (ar ? "اعرض الاستشارة المجانية" : "Show free consultation") : (ar ? "اعرض عرض الأسبوع" : "Show deal of the week")}
              aria-current={k === visual ? "true" : undefined}
              onClick={() => goTo(k)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
