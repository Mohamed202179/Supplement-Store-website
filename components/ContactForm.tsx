"use client";
// نموذج التواصل: تواصل واتساب فعلي (قرار المالك 2026-12-28).
// الزرار بيفتح واتساب على رقم المتجر من الإعدادات، والرسالة جاهزة بالاسم
// ووسيلة التواصل ونص الرسالة — العميل يدوس إرسال هناك. مفيش «اترسل» وهمي
// ومفيش تخزين عندنا. لو رقم واتساب مش محفوظ في الإعدادات، بنرجع للإيميل
// (mailto بنفس الرسالة) بدل ما النموذج يبقى ميت.
import { useState } from "react";
import { useTr } from "./TextProvider";
import { waLink } from "@/lib/whatsapp";
import type { Lang } from "@/lib/types";

export default function ContactForm({ lang, whatsapp, email }: { lang: Lang; whatsapp?: string; email?: string }) {
  const tr = useTr();
  const ar = lang === "ar";
  const [opened, setOpened] = useState(false);
  const [blockedHref, setBlockedHref] = useState("");
  const [error, setError] = useState("");
  const wa = waLink(whatsapp);
  const mail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email ?? "").trim()) ? String(email).trim() : "";

  if (!wa && !mail) {
    return (
      <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 font-bold text-amber-900">
        {ar ? "بيانات التواصل لسه مش متسجلة على الموقع دلوقتي." : "Contact details are not set up on the site yet."}
      </p>
    );
  }

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "").trim();
    const contact = String(f.get("contact") ?? "").trim();
    const message = String(f.get("message") ?? "").trim();
    if (!name || !contact || !message) {
      setOpened(false);
      setBlockedHref("");
      setError(ar ? "كمّل الاسم ووسيلة التواصل والرسالة." : "Fill in your name, contact details, and message.");
      return;
    }
    setError("");
    const text = ar
      ? `أهلاً، أنا ${name}.\nوسيلة التواصل: ${contact}\nرسالتي: ${message}`
      : `Hi, I'm ${name}.\nContact: ${contact}\nMessage: ${message}`;
    const href = wa ? waLink(whatsapp, text) : `mailto:${mail}?subject=${encodeURIComponent(ar ? "رسالة من الموقع" : "Website message")}&body=${encodeURIComponent(text)}`;
    const win = window.open(href, "_blank", "noopener,noreferrer");
    if (!win) {
      // حاجب النوافذ منع الفتح: ما نقولش «شكرًا» على حاجة ما اتفتحتش،
      // وبندي العميل رابط مباشر يدوسه بنفسه.
      setOpened(false);
      setBlockedHref(href);
      return;
    }
    setBlockedHref("");
    setOpened(true);
  };

  return (
    <form className="grid gap-3" onSubmit={submit} onChange={() => { setOpened(false); setBlockedHref(""); setError(""); }}>
      <label className="block">
        <span className="mb-1 block text-sm font-bold">{tr("contactFormName", lang)}</span>
        <input required name="name" maxLength={80} autoComplete="name" className="input" placeholder={tr("contactFormName", lang)} />
      </label>
      {/* إيميل أو موبايل: نص حر مش type=email عشان رقم الموبايل يعدي. */}
      <label className="block">
        <span className="mb-1 block text-sm font-bold">{tr("contactFormEmail", lang)}</span>
        <input required name="contact" maxLength={120} className="input" dir="auto" inputMode="email" autoComplete="email" placeholder={tr("contactFormEmail", lang)} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-bold">{tr("contactFormMessage", lang)}</span>
        <textarea required name="message" maxLength={1000} rows={5} className="input" placeholder={tr("contactFormMessage", lang)} />
      </label>
      <button className="btn btn-primary">{wa ? tr("contactFormSend", lang) : (ar ? "إرسال بالإيميل" : "Send by email")}</button>
      <p className="text-xs text-neutral-500">
        {wa
          ? (ar ? "هيفتح واتساب على رقم المتجر ورسالتك جاهزة — دوس إرسال هناك." : "Opens WhatsApp to the store number with your message ready — press send there.")
          : (ar ? "هيفتح الإيميل ورسالتك جاهزة — دوس إرسال هناك." : "Opens your email with the message ready — press send there.")}
      </p>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-4 font-bold text-red-700">{error}</p>}
      {blockedHref && (
        <p role="alert" className="rounded-xl bg-amber-50 p-4 font-bold text-amber-900">
          {ar ? "المتصفح منع فتح النافذة. " : "Your browser blocked the new window. "}
          <a href={blockedHref} target="_blank" rel="noopener noreferrer" className="underline">
            {wa ? (ar ? "افتح واتساب من هنا" : "Open WhatsApp here") : (ar ? "افتح الإيميل من هنا" : "Open your email here")}
          </a>
        </p>
      )}
      {opened && <p role="status" className="rounded-xl bg-brand-50 p-4 font-bold text-brand-700">{tr("contactFormThanks", lang)}</p>}
    </form>
  );
}
