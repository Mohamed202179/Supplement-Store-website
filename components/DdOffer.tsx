"use client";
// نافذة عرض الترحيب (الخصم) من القالب: خلفية غامقة، كارت أبيض، صورة فوق،
// عنوان، نص، اسم وموبايل، وبعدها كود الخصم وزرار النسخ.
// ما بتفتحش خالص لو مفيش كود شغال في الكوبونات (بيتحدد في السيرفر)،
// وبتفتح مرة واحدة لكل زائر. مفيش أي وعد بخصم مش موجود في المتجر.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const SEEN = "dd-offer-seen";

export default function DdOffer({ lang, code, percent, image }: { lang: "ar" | "en"; code: string; percent: number; image?: string }) {
  const ar = lang === "ar";
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (!code) return;
    if (typeof window === "undefined") return;
    const p = window.location.pathname;
    if (/\/(cart|checkout|admin|account)(\/|$)/.test(p)) return;
    let seen = false;
    try { seen = !!localStorage.getItem(SEEN); } catch { seen = true; }
    if (seen) return;
    const t = window.setTimeout(() => setOpen(true), 4000);
    return () => window.clearTimeout(t);
  }, [code]);

  function close() {
    setOpen(false);
    try { localStorage.setItem(SEEN, "1"); } catch { /* ignore */ }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(code); setCopied(true); } catch { setCopied(false); }
  }

  if (!open) return null;

  // البوابة على <body> مش جوه غلاف الصفحة: أي transform على الأب بيخلي position: fixed
  // يتحسب عليه بدل الشاشة، فالنافذة كانت بتنزل تحت في الصفحة بدل ما تتوسط الشاشة.
  return createPortal(
    <div className="dd-offer-wrap" role="dialog" aria-modal="true" aria-labelledby="dd-offer-title">
      <button className="dd-offer-backdrop" aria-label={ar ? "إغلاق" : "Close"} onClick={close} />
      <div className="dd-offer-card">
        <button className="dd-offer-close" aria-label={ar ? "إغلاق" : "Close"} onClick={close}>×</button>
        <div className="dd-offer-stage" aria-hidden="true">
          {image ? (
            // صورة المالك: بتغطي البلوك بالكامل بتقص (cover) من غير تشويه.
            // eslint-disable-next-line @next/next/no-img-element
            <img className="dd-offer-photo" src={image} alt="" />
          ) : null}
        </div>
        <div className="dd-offer-body">
          <p className="dd-offer-eyebrow">{ar ? "عرض الترحيب" : "Welcome offer"}</p>
          {done ? (
            <>
              <h2 id="dd-offer-title" className="dd-offer-title">{ar ? "الكود جاهز" : "Your code is ready"}</h2>
              <p className="dd-offer-text">
                {ar ? "اكتب الكود في خانة كود الخصم في صفحة الدفع، والخصم بيتحسب على أول طلب ليك." : "Type the code in the coupon field at checkout and the discount applies to your first order."}
              </p>
              <div className="dd-offer-coupon">
                <bdi dir="ltr">{code}</bdi>
                <button className="dd-offer-copy" onClick={copy}>{copied ? (ar ? "اتنسخ" : "Copied") : (ar ? "انسخ الكود" : "Copy code")}</button>
              </div>
            </>
          ) : (
            <>
              <h2 id="dd-offer-title" className="dd-offer-title">
                {percent > 0 ? (ar ? `خصم ${percent}٪ على أول طلب` : `${percent}% off your first order`) : (ar ? "خصم على أول طلب" : "A discount on your first order")}
              </h2>
              <p className="dd-offer-text">
                {ar ? "اكتب اسمك ورقم موبايلك، والكود هيظهرلك هنا على طول تقدر تنسخه وتستخدمه في أول طلب." : "Add your name and mobile and the code appears right here to copy and use on your first order."}
              </p>
              <div className="dd-offer-form">
                <label className="dd-offer-label" htmlFor="dd-offer-name">{ar ? "الاسم" : "Name"}</label>
                <input id="dd-offer-name" className="dd-offer-input" value={name} onChange={(e) => setName(e.target.value)} />
                <label className="dd-offer-label" htmlFor="dd-offer-phone">{ar ? "رقم الموبايل" : "Mobile"}</label>
                <input id="dd-offer-phone" className="dd-offer-input" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                <button className="dd-offer-submit" onClick={() => setDone(true)}>{ar ? "اعرض الكود" : "Show my code"}</button>
                <button className="dd-offer-later" onClick={close}>{ar ? "لا شكرًا" : "No thanks"}</button>
              </div>
            </>
          )}
        </div>
        <div className="dd-offer-strip">{ar ? "منتجات أصلية ١٠٠٪ · توصيل لكل المحافظات" : "100% authentic · delivery nationwide"}</div>
      </div>
    </div>,
    document.body
  );
}
