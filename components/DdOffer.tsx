"use client";
// نافذة عرض الترحيب (الخصم) من القالب، كارت واحد قصير:
// صورة، «عرض الترحيب»، العنوان، سطر واحد، خانة إيميل، «متابعة»، «لا شكرًا».
// «متابعة» بتقفل النافذة وبتودّيه صفحة تسجيل الحساب الحقيقية (/account) ومعاها
// الإيميل اللي كتبه هنا، عشان صفحة التسجيل تملا خانة الإيميل بس.
// ما بتفتحش خالص لو مفيش كود شغال في الكوبونات (بيتحدد في السيرفر)،
// وبتفتح مرة واحدة لكل زائر. مفيش أي وعد بخصم مش موجود في المتجر.
import { useEffect, useRef, useState } from "react";
import { num } from "@/lib/format";
import { createPortal } from "react-dom";
import VariantImg from "./VariantImg";
import { trapTab } from "./useFocusTrap";
import { loadCustomer } from "@/lib/customer";

const SEEN = "dd-offer-seen";

// الكود نفسه ما بيتبعتش للمتصفح خالص: النافذة بتعرف بس إن فيه عرض شغال
// ونسبته، والكود بيظهر في الحساب بعد تأكيد الإيميل من /api/offer.
export default function DdOffer({ lang, percent, image }: { lang: "ar" | "en"; percent: number; image?: string }) {
  const ar = lang === "ar";
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const cardRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = window.location.pathname;
    if (/\/(cart|checkout|admin|account)(\/|$)/.test(p)) return;
    let seen = false;
    try { seen = !!localStorage.getItem(SEEN); } catch { seen = true; }
    if (seen) return;
    // عميل مسجل أصلًا ما تطلعلوش «سجّل دلوقتي» (continue20).
    try { if (loadCustomer()) { localStorage.setItem(SEEN, "1"); return; } } catch { /* ignore */ }
    // ما تفتحش فوق تفاعل جارٍ (درج/قائمة/بحث/كتابة في خانة): بتتأجل
    // وتتعاد المحاولة كل ثانية لحد ما الصفحة تفضى. نفس النافذة والمحتوى.
    let t = 0;
    const tryOpen = () => {
      const ae = document.activeElement as HTMLElement | null;
      const typing = !!ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.tagName === "SELECT" || ae.isContentEditable);
      const busy = document.hidden || typing || !!document.querySelector('[aria-modal="true"], [role="dialog"]:not(.dd-offer-wrap)');
      if (busy) { t = window.setTimeout(tryOpen, 1000); return; }
      setOpen(true);
    };
    t = window.setTimeout(tryOpen, 4000);
    return () => window.clearTimeout(t);
  }, []);

  // إغلاق بـ Escape، قفل سكرول الصفحة، تركيز أولي، وحبس Tab جوه الكارت
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const prevFocus = document.activeElement as HTMLElement | null;
    // التركيز التلقائي على الديسكتوب بس: على الموبايل كان بيفتح الكيبورد
    // أول ما النافذة تظهر وبيغطيها. العميل يدوس الخانة بنفسه لو عايز يكتب.
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      cardRef.current?.querySelector<HTMLInputElement>("#dd-offer-email")?.focus();
    } else {
      // لمس: التركيز على الكارت نفسه بدل ما يفضل ورا aria-modal،
      // ومن غير فتح كيبورد (continue11).
      cardRef.current?.focus({ preventScroll: true });
    }
    // حبس Tab على الـwrap كله بنفس نمط درج السلة/الفلاتر: الحبس القديم
    // كان بيبص على الكارت بس، فالتركيز لو برّه الكارت بيهرب للصفحة
    // اللي ورا aria-modal. زرار الخلفية برّه ترتيب Tab أصلًا (تحت).
    const trap = trapTab(wrapRef);
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      trap(e);
    };
    window.addEventListener("keydown", f);
    return () => { document.body.style.overflow = prevOverflow; window.removeEventListener("keydown", f); prevFocus?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function close() {
    setOpen(false);
    try { localStorage.setItem(SEEN, "1"); } catch { /* ignore */ }
  }

  // «متابعة»: بنقفل النافذة وبنروح صفحة تسجيل الحساب بنفس الإيميل اللي كتبه.
  // الصفحة بتفتح تبويب «حساب جديد» وبتحط الإيميل في خانته، والباقي فاضي.
  function next(e: React.FormEvent) {
    e.preventDefault();
    const v = email.trim();
    if (!v) return;
    close();
    // الإيميل في sessionStorage مش الـURL: ما يفضلش في شريط العنوان
    // وسجل المتصفح ولوج السيرفر (continue20).
    try { sessionStorage.setItem("dd-signup-email", v); } catch { /* ignore */ }
    window.location.assign(`/${lang}/account?signup=1`);
  }

  if (!open) return null;

  // البوابة على <body> مش جوه غلاف الصفحة: أي transform على الأب بيخلي position: fixed
  // يتحسب عليه بدل الشاشة، فالنافذة كانت بتنزل تحت في الصفحة بدل ما تتوسط الشاشة.
  return createPortal(
    <div className="dd-offer-wrap" ref={wrapRef} role="dialog" aria-modal="true" aria-labelledby="dd-offer-title">
      {/* الخلفية للضغط بالماوس/اللمس بس: برّه Tab عشان ما تبقاش محطة
          تركيز مكررة (زرار الإغلاق وEscape موجودين) ولا مخرج من الحبس. */}
      <button className="dd-offer-backdrop" tabIndex={-1} aria-hidden="true" onClick={close} />
      <div className="dd-offer-card" ref={cardRef} tabIndex={-1}>
        <button className="dd-offer-close" aria-label={ar ? "إغلاق" : "Close"} onClick={close}>×</button>
        <div className="dd-offer-stage" aria-hidden="true">
          {image ? (
            // صورة المالك: بتغطي البلوك بالكامل بتقص (cover) من غير تشويه،
            // وبنسخة w1200 من نفس نظام النسخ بدل الأصل الخام.
            <VariantImg className="dd-offer-photo" src={image} size="hero" sizes="(max-width: 640px) 100vw, 560px" />
          ) : null}
        </div>
        <div className="dd-offer-body">
          <p className="dd-offer-eyebrow">{ar ? "عرض الترحيب" : "Welcome offer"}</p>
          <h2 id="dd-offer-title" className="dd-offer-title">
            {percent > 0 ? (ar ? `خصم ${num(percent, lang)}٪ على أول طلب` : `${percent}% off your first order`) : (ar ? "خصم على أول طلب" : "A discount on your first order")}
          </h2>
          <p className="dd-offer-text">
            {ar ? "سجّل دلوقتي" : "Sign up now"}
          </p>
          <form className="dd-offer-form" onSubmit={next}>
            <label className="dd-offer-label" htmlFor="dd-offer-email">{ar ? "الإيميل" : "Email"}</label>
            <input id="dd-offer-email" required type="email" autoComplete="email" className="dd-offer-input" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button type="submit" className="dd-offer-submit">{ar ? "متابعة" : "Continue"}</button>
            <button type="button" className="dd-offer-later" onClick={close}>{ar ? "لا شكرًا" : "No thanks"}</button>
          </form>
        </div>
        <div className="dd-offer-strip">{ar ? "منتجات أصلية ١٠٠٪ · توصيل لكل المحافظات" : "100% authentic · delivery nationwide"}</div>
      </div>
    </div>,
    document.body
  );
}
