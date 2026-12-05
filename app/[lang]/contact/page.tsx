"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import { MessageCircle, Mail, Phone, Clock } from "lucide-react";
import PageHero from "@/components/PageHero";
import { brand } from "@/lib/brand";
import { tr } from "@/lib/i18n";
import { t } from "@/lib/format";
import type { Lang } from "@/lib/types";

export default function Contact() {
  const lang = (useParams().lang as Lang) || "ar"; const ar = lang === "ar";
  const [sent, setSent] = useState(false);
  const rows = [[MessageCircle, "WhatsApp", `https://wa.me/${brand.whatsapp}`], [Phone, brand.phone, `tel:${brand.phone.replace(/\s/g, "")}`], [Mail, brand.email, `mailto:${brand.email}`], [Clock, t(brand.hours, lang), ""]] as const;
  return (
    <>
      <PageHero title={tr("contact", lang)} sub={ar ? "بنرد خلال ساعات العمل." : "We reply during opening hours."} />
      <div className="container-x grid gap-10 py-12 md:grid-cols-2">
        <ul className="space-y-4">{rows.map(([I, label, href], i) => <li key={i} className="flex items-center gap-3 rounded-xl border p-4"><I className="text-brand-600" />{href ? <a href={href} dir="ltr" className="font-bold hover:underline">{label}</a> : <span className="font-bold">{label}</span>}</li>)}</ul>
        {sent ? <p className="rounded-xl bg-brand-50 p-6 font-bold text-brand-700">{ar ? "شكرًا! (نموذج تجريبي، الرسالة لم تُرسل)" : "Thanks! (demo form, nothing was sent)"}</p> : (
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
            <input required className="input" placeholder={ar ? "الاسم" : "Name"} />
            <input required className="input" dir="ltr" placeholder="Email / Phone" />
            <textarea required rows={5} className="input" placeholder={ar ? "رسالتك" : "Your message"} />
            <button className="btn btn-primary">{ar ? "إرسال" : "Send"}</button>
          </form>
        )}
      </div>
    </>
  );
}
