"use client";
// شريط اللوجوهات في الرئيسية: صف بيلف، صور بس من غير أسماء ماركات.
// الصور بتيجي من إعدادات الموقع (تعديلها من الأدمن: إضافة/تغيير/حذف صورة)،
// ولو مفيش حاجة محفوظة بتظهر العشرين لوجو الافتراضية.
// المالك يقدر يمسك الشريط بإيده: بيتوقف تحت صباعه/الماوس، بيتسحب يمين وشمال،
// ويفضل واقف مكان ما سابه، وبعدها اللف بيكمل لوحده.
// لو اللوجو مربوط بماركة من الأدمن، الضغط عليه بيفتح منتجات الماركة دي.
import { useEffect, useRef, useState } from "react";
import IntentLink from "./IntentLink";
import { balancedBrandLogo, balancedBrandLogoSize, DEFAULT_BRAND_LOGOS } from "@/lib/brandLogos";

type Props = { lang: "ar" | "en"; logos?: string[]; brands?: Record<string, string> };

export default function DdBrands({ lang, logos, brands }: Props) {
  const ar = lang === "ar";
  // قايمة محفوظة فاضية = مفيش شريط (المالك حذف الكل)؛ الافتراضية بس
  // لما مفيش قايمة أصلًا.
  const list = (logos === undefined ? DEFAULT_BRAND_LOGOS : logos).filter(Boolean);
  // السحب بيكتب transform مباشرة بدل setState يعيد رندر ٤٠ لوجو مع كل
  // حركة، وعرض الشريط بيتماس مرة عند بداية السحب مش مع كل حركة.
  const dragEl = useRef<HTMLDivElement>(null);
  const dxRef = useRef(0);
  const [dragging, setDragging] = useState(false);
  // الشريط يفضل واقف لحظة بعد رفع الصباع لحد ما الضغطة تعدي، فالضغطة
  // ما تهبطش على لوجو تاني اتحرك تحتها.
  const [hold, setHold] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (holdTimer.current) clearTimeout(holdTimer.current); }, []);
  const releaseHold = () => {
    setHold(true);
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(() => setHold(false), 350);
  };
  const start = useRef({ x: 0, base: 0, moved: false, limit: 300, width: 0, id: -1 });
  const applyDx = (px: number) => {
    dxRef.current = px;
    if (dragEl.current) dragEl.current.style.transform = `translateX(${px}px)`;
  };
  const draggingRef = useRef(false);
  // شبكة أمان (فحص 2026-12-30): سحبة ماوس ناقصة على الديسكتوب — الرفع
  // بره الشريط قبل الالتقاط — كانت بتسيب dragging شغالة واللف واقف
  // نهائيًا لحد إعادة تحميل الصفحة. نهاية السحب بتتسمع على النافذة
  // كلها، وفيه سقف زمني بيحرر الوقفة لو النهاية ضاعت خالص.
  useEffect(() => {
    if (!dragging) return;
    const end = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      setDragging(false);
      releaseHold();
      const w = start.current.width;
      if (w > 0) applyDx(dxRef.current % w);
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("blur", end);
    const cap = setTimeout(end, 10000);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("blur", end);
      clearTimeout(cap);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging]);
  if (!list.length) return null;

  const brandOf = (src: string) => (brands?.[src] ?? "").trim();

  const plate = (src: string, i: number, dup: boolean) => {
    const brand = brandOf(src);
    // العشرين المتوازنة بتتعرض بملفها المتوازن بارتفاع موحد (التوازن جوه
    // الملف)، وأي صورة أدمن تانية بتتعرض زي ما هي. الترتيب وربط الضغطة
    // بالمارة جايين من القايمة المحفوظة وما بيتغيروش.
    const balanced = balancedBrandLogo(src, brand);
    const dims = balancedBrandLogoSize(balanced);
    const art = (
      <span className={`dd-bl-plate${balanced ? " is-balanced" : ""}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={balanced ?? src} alt={brand || decodeURIComponent((src.split("/").pop() ?? "").replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ")).trim()} loading="lazy" decoding="async" draggable={false} {...(dims ?? {})} {...({ fetchpriority: "low" } as Record<string, string>)} />
      </span>
    );
    return (
      <span key={`${src}-${i}`} className="dd-bl">
        {brand ? (
          <IntentLink prefetch={false} warmOnHover={false} href={`/${lang}/collections/all?brand=${encodeURIComponent(brand)}`} ariaLabel={ar ? `منتجات ${brand}` : `${brand} products`} className="dd-bl-link" draggable={false} tabIndex={dup ? -1 : undefined} onDragStart={(e) => e.preventDefault()}>
            {art}
          </IntentLink>
        ) : art}
      </span>
    );
  };

  const set = (dup: boolean) => (
    <div className="dd-bm-set" aria-hidden={dup || undefined}>
      {list.map((src, i) => plate(src, i, dup))}
    </div>
  );

  return (
    <section className="container-x mt-14">
      <h2 className="dd-bs-head">{ar ? "تسوق حسب الماركة" : "Shop by brand"}</h2>
      <div className="dd-bm">
        <div
          ref={dragEl}
          className={`dd-bm-drag${dragging ? " is-dragging" : ""}`}
          onDragStart={(e) => e.preventDefault()}
          onFocus={() => setFocusWithin(true)}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocusWithin(false); }}
          onPointerDown={(e) => {
            // صباع تاني أثناء سحبة شغالة ما يحرّكش الشريط من مكانه.
            if (draggingRef.current) return;
            const w = (e.currentTarget as HTMLElement).scrollWidth || 1200;
            start.current = { x: e.clientX, base: dxRef.current, moved: false, limit: Math.max(300, w / 2), width: w / 2, id: e.pointerId };
            draggingRef.current = true;
            setDragging(true);
            // الالتقاط بيحصل بس بعد ما السحب يبدأ فعلًا: الالتقاط من أول
            // لمسة كان بيخطف الضغطة من لينك اللوجو فالماوس ما بينقّلش.
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current || start.current.id !== e.pointerId) return;
            const d = e.clientX - start.current.x;
            if (Math.abs(d) > 3 && !start.current.moved) {
              start.current.moved = true;
              (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
            }
            // حد للسحب: نص عرض الشريط، عشان اللوجوهات ما تترميش بره الشاشة
            const limit = start.current.limit;
            applyDx(Math.max(-limit, Math.min(limit, start.current.base + d)));
          }}
          onPointerUp={(e) => { if (start.current.id !== e.pointerId) return; draggingRef.current = false; setDragging(false); releaseHold(); const w = start.current.width; if (w > 0) applyDx(dxRef.current % w); }}
          onPointerCancel={(e) => { if (start.current.id !== e.pointerId) return; draggingRef.current = false; setDragging(false); const w = start.current.width; if (w > 0) applyDx(dxRef.current % w); }}
          // السحب مش بيفتح لينك: بنلغي ضغطة السحب مرة واحدة بس، وضغطة
          // الكيبورد (detail=0) ما بتتلغيش أبدًا. الإزاحة بتتطبّع modulo
          // عرض مجموعة واحدة عند الرفع، فالشريط ما يبانش فاضي واللفة متماثلة.
          onClickCapture={(e) => { if (e.detail === 0) return; if (start.current.moved) { start.current.moved = false; e.preventDefault(); e.stopPropagation(); } }}
        >
          {/* مدة اللف بتزيد مع عدد الصور: 3.2 ثانية لكل لوجو — أسرع من الأول بشكل
              ملحوظ (كانت 5.5) ولسه مقروء. */}
          <div className="dd-bm-track"
            style={{ animationDuration: `${Math.round(list.length * 3.2)}s`, animationPlayState: dragging || hold || focusWithin ? "paused" : undefined }}>
            {set(false)}
            {set(true)}
          </div>
        </div>
      </div>
    </section>
  );
}
