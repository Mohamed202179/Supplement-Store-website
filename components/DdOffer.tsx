"use client";
// نافذة عرض الترحيب (الخصم) من القالب، على خطوتين قصيرتين:
// خطوة ١: صورة، «عرض الترحيب»، العنوان، سطر واحد، خانة إيميل، زرار، «لا شكرًا».
// خطوة ٢ (بعد ما يكتب الإيميل): باقي خانات الحساب (باسورد، الاسم، الموبايل) مضغوطة،
// وبعدها نفس تسجيل /account (lib/customer.ts → signUp)، ثم حالة «أكّد إيميلك»
// زي صفحة الحساب، وكود الخصم وزرار النسخ. من غير بلوك صورة في الخطوة ٢.
// ما بتفتحش خالص لو مفيش كود شغال في الكوبونات (بيتحدد في السيرفر)،
// وبتفتح مرة واحدة لكل زائر. مفيش أي وعد بخصم مش موجود في المتجر.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { resendConfirmation, signUp } from "@/lib/customer";

const SEEN = "dd-offer-seen";

export default function DdOffer({ lang, code, percent, image }: { lang: "ar" | "en"; code: string; percent: number; image?: string }) {
  const ar = lang === "ar";
  const [open, setOpen] = useState(false);
  // ١ = الإيميل بس، ٢ = باقي بيانات الحساب. الخطوة ٢ بتيجي بعد الإيميل بس.
  const [step, setStep] = useState<1 | 2>(1);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);
  // نفس خانات التسجيل بتاعة /account بالظبط (اسم، موبايل، إيميل، باسورد).
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  // الإيميل اللي اتبعتتله رسالة التأكيد — نفس حالة «أكّد إيميلك» بتاعة صفحة الحساب.
  const [confirmEmail, setConfirmEmail] = useState("");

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

  // الخطوة ١: الإيميل بس. مفيش أي نداء للشبكة هنا — بنكمّل للخطوة ٢.
  function next(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!email.trim()) return;
    setStep(2);
  }

  // نفس نداء التسجيل بتاع /account (lib/customer.ts → signUp) بنفس البيانات:
  // لو التأكيد مطلوب في المشروع، بيرجع needsConfirm ونعرض نفس رسالة التأكيد،
  // والكود بيظهر بعدها. لو التأكيد مش مطلوب، الكود بيظهر على طول.
  async function createAccount(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setNote(""); setBusy(true);
    try {
      const r = await signUp(email, password, name, phone, ar, lang);
      if (r.needsConfirm) setConfirmEmail(email.trim());
      setDone(true);
    } catch (err: any) {
      setError(String(err?.message || (ar ? "حصلت مشكلة" : "Something went wrong")));
    } finally { setBusy(false); }
  }

  async function resend() {
    setError(""); setNote(""); setBusy(true);
    try {
      await resendConfirmation(confirmEmail, ar, lang);
      setNote(ar ? "بعتناها تاني." : "Sent again.");
    } catch (err: any) {
      setError(String(err?.message || (ar ? "مش قادرين نبعت الرسالة" : "Could not send the email")));
    } finally { setBusy(false); }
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
        {/* بلوك الصورة في الخطوة ١ بس — الخطوة ٢ من غيره عشان تفضل قصيرة. */}
        {step === 1 && !done ? (
          <div className="dd-offer-stage" aria-hidden="true">
            {image ? (
              // صورة المالك: بتغطي البلوك بالكامل بتقص (cover) من غير تشويه.
              // eslint-disable-next-line @next/next/no-img-element
              <img className="dd-offer-photo" src={image} alt="" />
            ) : null}
          </div>
        ) : null}
        <div className={`dd-offer-body${step === 2 && !done ? " dd-offer-body--tight" : ""}`}>
          <p className="dd-offer-eyebrow">{ar ? "عرض الترحيب" : "Welcome offer"}</p>
          {confirmEmail ? (
            <div className="dd-offer-confirm">
              <p className="dd-offer-confirm-title">{ar ? "فاضل خطوة: أكّد إيميلك" : "One step left: confirm your email"}</p>
              <p>
                {ar ? `بعتنالك رسالة على ${confirmEmail}. افتحها ودوس على رابط التأكيد.` : `We sent a message to ${confirmEmail}. Open it and click the confirm link.`}
              </p>
              <button type="button" className="dd-offer-resend" disabled={busy} onClick={resend}>
                {ar ? "ابعت الرسالة تاني" : "Resend the email"}
              </button>
              {note && <p className="dd-offer-ok">{note}</p>}
              {error && <p className="dd-offer-error">{error}</p>}
            </div>
          ) : null}
          {done ? (
            <>
              <h2 id="dd-offer-title" className="dd-offer-title">{ar ? "الكود جاهز" : "Your code is ready"}</h2>
              <p className="dd-offer-text">
                {ar ? "استخدم الكود في أول طلب." : "Use the code on your first order."}
              </p>
              <div className="dd-offer-coupon">
                <bdi dir="ltr">{code}</bdi>
                <button className="dd-offer-copy" onClick={copy}>{copied ? (ar ? "اتنسخ" : "Copied") : (ar ? "انسخ الكود" : "Copy code")}</button>
              </div>
            </>
          ) : step === 1 ? (
            <>
              <h2 id="dd-offer-title" className="dd-offer-title">
                {percent > 0 ? (ar ? `خصم ${percent}٪ على أول طلب` : `${percent}% off your first order`) : (ar ? "خصم على أول طلب" : "A discount on your first order")}
              </h2>
              <p className="dd-offer-text">
                {ar ? `سجّل بإيميلك وخد ${percent}٪ على أول طلب.` : `Sign up with your email and get ${percent}% off your first order.`}
              </p>
              <form className="dd-offer-form" onSubmit={next}>
                <label className="dd-offer-label" htmlFor="dd-offer-email">{ar ? "الإيميل" : "Email"}</label>
                <input id="dd-offer-email" required type="email" autoComplete="email" className="dd-offer-input" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
                <button type="submit" className="dd-offer-submit">{ar ? "متابعة" : "Continue"}</button>
                <button type="button" className="dd-offer-later" onClick={close}>{ar ? "لا شكرًا" : "No thanks"}</button>
              </form>
            </>
          ) : (
            <>
              <h2 id="dd-offer-title" className="dd-offer-title dd-offer-title--tight">
                {ar ? `خصم ${percent}٪ على أول طلب` : `${percent}% off your first order`}
              </h2>
              <form className="dd-offer-form dd-offer-form--tight" onSubmit={createAccount}>
                <label className="dd-offer-label" htmlFor="dd-offer-password">{ar ? "الباسورد" : "Password"}</label>
                <input id="dd-offer-password" required minLength={6} type="password" autoComplete="new-password" className="dd-offer-input" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
                <label className="dd-offer-label" htmlFor="dd-offer-name">{ar ? "الاسم بالكامل" : "Full name"}</label>
                <input id="dd-offer-name" required minLength={3} autoComplete="name" className="dd-offer-input" value={name} onChange={(e) => setName(e.target.value)} />
                <label className="dd-offer-label" htmlFor="dd-offer-phone">{ar ? "رقم الموبايل" : "Mobile number"}</label>
                <input id="dd-offer-phone" required minLength={10} autoComplete="tel" className="dd-offer-input" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                {error && <p className="dd-offer-error">{error}</p>}
                <button type="submit" className="dd-offer-submit" disabled={busy}>{busy ? "…" : (ar ? "إنشاء الحساب" : "Create account")}</button>
                <button type="button" className="dd-offer-later" onClick={close}>{ar ? "لا شكرًا" : "No thanks"}</button>
              </form>
            </>
          )}
        </div>
        <div className="dd-offer-strip">{ar ? "منتجات أصلية ١٠٠٪ · توصيل لكل المحافظات" : "100% authentic · delivery nationwide"}</div>
      </div>
    </div>,
    document.body
  );
}
