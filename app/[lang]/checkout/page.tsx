"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, Lock } from "lucide-react";
import { useCart, shippingFor } from "@/components/CartProvider";
import { money } from "@/lib/format";
import { tr } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

const GOV = { ar: ["القاهرة", "الجيزة", "الإسكندرية", "القليوبية", "الدقهلية", "الشرقية", "أخرى"], en: ["Cairo", "Giza", "Alexandria", "Qalyubia", "Dakahlia", "Sharqia", "Other"] };

// Checkout stops at the payment step on purpose: no payment method is chosen yet.
// Form values live only in component state. Nothing is sent or stored.
export default function Checkout() {
  const lang = (useParams().lang as Lang) || "ar";
  const c = useCart();
  const [step, setStep] = useState<1 | 2>(1);
  const ship = shippingFor(c.subtotal);
  const ar = lang === "ar";
  if (c.lines.length === 0) return <div className="container-x py-24 text-center"><p className="mb-4 font-bold">{tr("emptyCart", lang)}</p><Link href={`/${lang}/collections/all`} className="btn btn-primary">{tr("continue", lang)}</Link></div>;
  const steps = [ar ? "بيانات التوصيل" : "Delivery details", ar ? "الدفع" : "Payment"];
  return (
    <div className="container-x py-8">
      <h1 className="mb-6 text-3xl font-black">{tr("checkout", lang)}</h1>
      <ol className="mb-8 flex items-center gap-3 text-sm font-bold">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className={`flex h-7 w-7 items-center justify-center rounded-full ${step > i + 1 ? "bg-green-600 text-white" : step === i + 1 ? "bg-brand-600 text-white" : "bg-neutral-200"}`}>{step > i + 1 ? <Check size={14} /> : i + 1}</span>{s}
            {i === 0 && <span className="mx-2 h-px w-10 bg-neutral-300" />}
          </li>
        ))}
      </ol>
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          {step === 1 ? (
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); setStep(2); window.scrollTo({ top: 0 }); }}>
              <input required className="input" placeholder={ar ? "الاسم بالكامل" : "Full name"} />
              <input required className="input" type="tel" dir="ltr" placeholder={ar ? "رقم الموبايل" : "Mobile number"} />
              <select className="input">{GOV[lang].map((g) => <option key={g}>{g}</option>)}</select>
              <input required className="input" placeholder={ar ? "المدينة / المنطقة" : "City / area"} />
              <input required className="input sm:col-span-2" placeholder={ar ? "العنوان بالتفصيل" : "Street address"} />
              <textarea className="input sm:col-span-2" rows={3} placeholder={ar ? "ملاحظات (اختياري)" : "Notes (optional)"} />
              <button className="btn btn-primary sm:col-span-2">{ar ? "المتابعة للدفع" : "Continue to payment"}</button>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="rounded-xl border-2 border-dashed border-brand-600 bg-brand-50 p-6">
                <div className="mb-2 flex items-center gap-2 text-lg font-black"><Lock size={18} />{tr("payPending", lang)}</div>
                <p className="text-neutral-700">{ar ? "مرحلة الدفع لسه متفعلتش. هيتم ربطها بعد ما تتحدد طريقة الدفع (دفع عند الاستلام، إنستا باي، فودافون كاش، أو بطاقة)." : "The payment step is not enabled yet. It will be connected once the payment method is decided (cash on delivery, InstaPay, Vodafone Cash or card)."}</p>
              </div>
              <div className="flex gap-3">
                <button className="btn btn-outline" onClick={() => setStep(1)}>{ar ? "رجوع" : "Back"}</button>
                <button className="btn flex-1 bg-neutral-300 text-neutral-500" disabled>{ar ? "تأكيد الطلب (قريبًا)" : "Place order (coming soon)"}</button>
              </div>
            </div>
          )}
        </div>
        <aside className="h-fit space-y-3 rounded-xl border bg-neutral-50 p-5 text-sm">
          <ul className="divide-y">{c.lines.map((l) => <li key={l.variantId} className="flex justify-between gap-3 py-2"><span>{l.name} <span className="text-neutral-500">× {l.qty}</span><br /><span className="text-xs text-neutral-500">{l.variant}</span></span><b>{money(l.price * l.qty, lang)}</b></li>)}</ul>
          <div className="flex justify-between"><span>{tr("subtotal", lang)}</span><b>{money(c.subtotal, lang)}</b></div>
          <div className="flex justify-between"><span>{tr("shippingL", lang)}</span><b>{ship === 0 ? tr("free", lang) : money(ship, lang)}</b></div>
          <div className="flex justify-between border-t pt-3 text-lg"><b>{tr("total", lang)}</b><b>{money(c.subtotal + ship, lang)}</b></div>
        </aside>
      </div>
    </div>
  );
}
