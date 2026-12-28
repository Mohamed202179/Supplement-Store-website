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
  const wa = waLink(whatsapp);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "").trim();
    const contact = String(f.get("contact") ?? "").trim();
    const message = String(f.get("message") ?? "").trim();
    const text = ar
      ? `أهلاً، أنا ${name}.\nوسيلة التواصل: ${contact}\nرسالتي: ${message}`
      : `Hi, I'm ${name}.\nContact: ${contact}\nMessage: ${message}`;
    const href = wa ? waLink(whatsapp, text) : email ? `mailto:${email}?subject=${encodeURIComponent(ar ? "رسالة من الموقع" : "Website message")}&body=${encodeURIComponent(text)}` : "";
    if (!href) return;
    window.open(href, "_blank", "noopener,noreferrer");
    setOpened(true);
  };

  return (
    <form className="grid gap-3" onSubmit={submit}>
      <input required name="name" autoComplete="name" aria-label={tr("contactFormName", lang)} className="input" placeholder={tr("contactFormName", lang)} />
      {/* إيميل أو موبايل: نص حر مش type=email عشان رقم الموبايل يعدي. */}
      <input required name="contact" autoComplete="email" aria-label={tr("contactFormEmail", lang)} className="input" dir="ltr" placeholder={tr("contactFormEmail", lang)} />
      <textarea required name="message" aria-label={tr("contactFormMessage", lang)} rows={5} className="input" placeholder={tr("contactFormMessage", lang)} />
      <button className="btn btn-primary">{wa ? tr("contactFormSend", lang) : (ar ? "إرسال بالإيميل" : "Send by email")}</button>
      <p className="text-xs text-neutral-500">
        {wa
          ? (ar ? "هيفتح واتساب على رقم المتجر ورسالتك جاهزة — دوس إرسال هناك." : "Opens WhatsApp to the store number with your message ready — press send there.")
          : (ar ? "هيفتح الإيميل ورسالتك جاهزة — دوس إرسال هناك." : "Opens your email with the message ready — press send there.")}
      </p>
      {opened && <p role="status" className="rounded-xl bg-brand-50 p-4 font-bold text-brand-700">{tr("contactFormThanks", lang)}</p>}
    </form>
  );
}
