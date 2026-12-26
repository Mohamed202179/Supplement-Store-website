"use client";
// نموذج التواصل (تجريبي: مفيش إرسال ولا تخزين). النصوص بتيجي من شاشة نصوص الموقع.
import { useState } from "react";
import { useTr } from "./TextProvider";
import type { Lang } from "@/lib/types";

export default function ContactForm({ lang }: { lang: Lang }) {
  const tr = useTr();
  const [sent, setSent] = useState(false);
  if (sent) return <p className="rounded-xl bg-brand-50 p-6 font-bold text-brand-700">{tr("contactFormThanks", lang)}</p>;
  return (
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
      <input required name="name" autoComplete="name" aria-label={tr("contactFormName", lang)} className="input" placeholder={tr("contactFormName", lang)} />
      <input required name="email" type="email" autoComplete="email" aria-label={tr("contactFormEmail", lang)} className="input" dir="ltr" placeholder={tr("contactFormEmail", lang)} />
      <textarea required name="message" aria-label={tr("contactFormMessage", lang)} rows={5} className="input" placeholder={tr("contactFormMessage", lang)} />
      <button className="btn btn-primary">{tr("contactFormSend", lang)}</button>
    </form>
  );
}
