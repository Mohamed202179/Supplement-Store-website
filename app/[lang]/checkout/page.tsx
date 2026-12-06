"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, Lock, Truck, Wallet, Banknote, AlertCircle } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { money } from "@/lib/format";
import { useTr } from "@/components/TextProvider";
import type { Lang } from "@/lib/types";
import { brand } from "@/lib/brand";
import { GOVERNORATES, PAYMENT_LABEL, STATE_LABEL, loadSettings, newIdempotencyKey, type PaymentMethod, type PlacedOrder, type StoreSettings } from "@/lib/orders";
import { checkCoupon } from "@/lib/pricing";
import { validSession, loadProfile } from "@/lib/customer";
import { useAdminMode } from "@/components/AdminModeProvider";

export default function Checkout() {
  const lang = (useParams().lang as Lang) || "ar";
  const tr = useTr();
  const ar = lang === "ar";
  const c = useCart();
  const { editMode, setPreview } = useAdminMode();

  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState({ name: "", phone: "", governorate: "", city: "", address: "", notes: "" });
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const [reference, setReference] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const [orderKey, setOrderKey] = useState("");
  const [authChecked, setAuthChecked] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [customerEmail, setCustomerEmail] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [checking, setChecking] = useState(false);
  const [settings, setSettings] = useState<StoreSettings>({
    shippingFlat: brand.commerce.shippingFlat, freeFrom: brand.commerce.freeFrom,
    instapay: brand.payment.instapay.handle, vodafoneCash: brand.payment.vodafoneCash.number, whatsapp: brand.whatsapp,
  });

  // الشراء بحساب: من غير جلسة مفيش طلب. السلة محفوظة على الجهاز فمش بتضيع.
  useEffect(() => {
    (async () => {
      const s = await validSession();
      setSignedIn(Boolean(s));
      setCustomerEmail(s?.email ?? "");
      setAuthChecked(true);
      if (!s) return;
      try {
        const p = await loadProfile();
        if (p) setForm((f) => ({
          name: f.name || p.full_name || "",
          phone: f.phone || p.phone || "",
          governorate: f.governorate || p.governorate || "",
          city: f.city || p.city || "",
          address: f.address || p.address || "",
          notes: f.notes,
        }));
      } catch { /* profile optional */ }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadSettings({
      shippingFlat: brand.commerce.shippingFlat, freeFrom: brand.commerce.freeFrom,
      instapay: brand.payment.instapay.handle, vodafoneCash: brand.payment.vodafoneCash.number, whatsapp: brand.whatsapp,
    }).then(setSettings);
  }, []);

  const discount = coupon?.discount ?? 0;
  // لازم كل الـ hooks تتنفذ قبل أي return بدري، وإلا الصفحة بتقع (React #300).
  useEffect(() => { setCoupon(null); setCouponMsg(""); }, [c.subtotal]);

  const shipping = useMemo(() => (c.subtotal === 0 || c.subtotal >= settings.freeFrom ? 0 : settings.shippingFlat), [c.subtotal, settings]);
  const total = Math.max(0, c.subtotal - discount) + shipping;

  async function applyCoupon() {
    const code = couponInput.trim();
    setCouponMsg("");
    if (!code) { setCoupon(null); return; }
    setChecking(true);
    try {
      const r = await checkCoupon(code, c.subtotal);
      setCoupon(r);
      setCouponMsg(ar ? `الكوبون اتطبق: خصم ${money(r.discount, lang)}` : `Coupon applied: ${money(r.discount, lang)} off`);
    } catch (e: any) {
      setCoupon(null);
      setCouponMsg(String(e?.message || (ar ? "الكوبون غير صحيح" : "Invalid coupon")));
    } finally { setChecking(false); }
  }

  if (editMode) {
    return (
      <div className="container-x py-16">
        <div className="mx-auto max-w-md rounded-xl border-2 border-amber-400 bg-amber-50 p-6 text-center">
          <h1 className="mb-2 text-2xl font-black">{ar ? "أنت في وضع التعديل" : "You are in edit mode"}</h1>
          <p className="mb-4 text-sm text-neutral-700">
            {ar ? "الشراء مقفول على حساب الأدمن. لو عايز تجرب الطلب زي العميل، حوّل للمعاينة." : "Buying is off for an admin session. Switch to preview to try an order as a customer."}
          </p>
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => setPreview(true)} className="btn btn-primary">{ar ? "عرض كالعميل" : "Preview as customer"}</button>
            <Link href={`/${lang}/admin`} className="btn btn-outline">{ar ? "لوحة التحكم" : "Dashboard"}</Link>
          </div>
        </div>
      </div>
    );
  }

  if (placed) {
    const wa = settings.whatsapp ? `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(ar ? `طلب رقم ${placed.invoice_number}` : `Order ${placed.invoice_number}`)}` : "";
    return (
      <div className="container-x py-16">
        <div className="mx-auto max-w-xl rounded-xl border-2 border-green-600 bg-green-50 p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-600 text-white"><Check size={28} /></div>
          <h1 className="mb-2 text-2xl font-black">{ar ? "تم تسجيل طلبك" : "Order placed"}</h1>
          <p className="mb-1 text-lg font-bold">{ar ? "رقم الطلب" : "Order number"}: #{placed.invoice_number}</p>
          <p className="mb-4">{ar ? "الإجمالي" : "Total"}: <b>{money(placed.total, lang)}</b></p>
          <p className="mb-4 text-sm text-neutral-700">{STATE_LABEL[placed.state]?.[lang] ?? placed.state}</p>
          {placed.state === "awaiting_transfer" && (
            <div className="mb-4 rounded-lg bg-white p-4 text-sm text-neutral-800">
              {ar ? "حوّل المبلغ على " : "Transfer to "}
              <b>{method === "instapay" ? settings.instapay : settings.vodafoneCash}</b>
              {ar ? " وابعت صورة التحويل على واتساب عشان نأكد الطلب." : " and send the receipt on WhatsApp to confirm."}
            </div>
          )}
          {wa && <a href={wa} target="_blank" rel="noopener" className="btn btn-primary mb-3 inline-flex">{ar ? "ابعت التحويل على واتساب" : "Send receipt on WhatsApp"}</a>}
          <div><Link href={`/${lang}`} className="btn btn-outline">{ar ? "كمّل التسوق" : "Continue shopping"}</Link></div>
        </div>
      </div>
    );
  }

  if (authChecked && !signedIn) {
    return (
      <div className="container-x py-16">
        <div className="mx-auto max-w-md rounded-xl border-2 border-brand-600 bg-brand-50 p-6 text-center">
          <h1 className="mb-2 text-2xl font-black">{ar ? "سجّل دخول الأول" : "Sign in first"}</h1>
          <p className="mb-4 text-sm text-neutral-700">
            {ar ? "الطلب من الموقع بقى بحساب. سجّل دخول أو اعمل حساب، وسلتك هتفضل زي ما هي." : "Orders now need an account. Sign in or create one, and your cart stays as it is."}
          </p>
          <Link href={`/${lang}/account`} className="btn btn-primary">{ar ? "دخول أو حساب جديد" : "Sign in or create account"}</Link>
        </div>
      </div>
    );
  }

  if (c.lines.length === 0) return <div className="container-x py-24 text-center"><p className="mb-4 font-bold">{tr("emptyCart", lang)}</p><Link href={`/${lang}/collections/all`} className="btn btn-primary">{tr("continue", lang)}</Link></div>;

  const steps = [ar ? "بيانات التوصيل" : "Delivery details", ar ? "الدفع" : "Payment"];

  async function submit() {
    setError("");
    if (!method) { setError(ar ? "اختار طريقة الدفع" : "Choose a payment method"); return; }
    setSending(true);
    const key = orderKey || newIdempotencyKey();
    setOrderKey(key);
    const session = await validSession();
    if (!session) { setSending(false); setSignedIn(false); setError(ar ? "الجلسة انتهت، سجّل دخول تاني" : "Session expired, sign in again"); return; }
    try {
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({
          idempotency_key: key,
          customer: form,
          items: c.lines.filter((l) => !l.bundleId).map((l) => ({ product_id: l.variantId, qty: l.qty })),
          bundles: c.lines.filter((l) => l.bundleId).map((l) => ({ bundle_id: l.bundleId, qty: l.qty })),
          payment_method: method,
          payment_reference: reference,
          coupon: coupon?.code || undefined,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j?.ok) { setError(j?.error || (ar ? "حصلت مشكلة، جرّب تاني" : "Something went wrong, try again")); return; }
      setPlaced(j.order as PlacedOrder);
      c.clear();
    } catch {
      setError(ar ? "مش قادرين نوصل للسيرفر، جرّب تاني" : "Cannot reach the server, try again");
    } finally { setSending(false); }
  }

  const methods: PaymentMethod[] = brand.payment.methods;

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
              <input required minLength={3} className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={ar ? "الاسم بالكامل" : "Full name"} />
              <input required className="input" type="tel" dir="ltr" minLength={10} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder={ar ? "رقم الموبايل" : "Mobile number"} />
              <select required className="input" value={form.governorate} onChange={(e) => setForm({ ...form, governorate: e.target.value })}>
                <option value="">{ar ? "اختار المحافظة" : "Governorate"}</option>
                {GOVERNORATES.map((g) => <option key={g.en} value={g.ar}>{ar ? g.ar : g.en}</option>)}
              </select>
              <input className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder={ar ? "المدينة / المنطقة" : "City / area"} />
              <input required minLength={6} className="input sm:col-span-2" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder={ar ? "العنوان بالتفصيل" : "Street address"} />
              <textarea className="input sm:col-span-2" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder={ar ? "ملاحظات (اختياري)" : "Notes (optional)"} />
              <button className="btn btn-primary sm:col-span-2">{ar ? "المتابعة للدفع" : "Continue to payment"}</button>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="rounded-xl border bg-white p-5 text-sm">
                <div className="mb-2 flex items-center justify-between font-bold">
                  <span>{ar ? "التوصيل إلى" : "Deliver to"}</span>
                  <button type="button" className="text-brand-600 underline" onClick={() => setStep(1)}>{ar ? "تعديل" : "Edit"}</button>
                </div>
                <p>{form.name} · <span dir="ltr">{form.phone}</span></p>
                <p className="text-neutral-600">{[form.governorate, form.city, form.address].filter(Boolean).join(" — ")}</p>
              </div>

              <div className="space-y-3">
                <p className="font-bold">{ar ? "طريقة الدفع" : "Payment method"}</p>
                {methods.map((m) => (
                  <label key={m} className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 ${method === m ? "border-brand-600 bg-brand-50" : "border-neutral-200"}`}>
                    <input type="radio" name="pm" className="mt-1" checked={method === m} onChange={() => setMethod(m)} />
                    <span className="flex-1">
                      <span className="flex items-center gap-2 font-bold">
                        {m === "instapay" ? <Wallet size={16} /> : m === "vodafone_cash" ? <Banknote size={16} /> : <Truck size={16} />}
                        {PAYMENT_LABEL[m][lang]}
                      </span>
                      <span className="mt-1 block text-sm text-neutral-600">
                        {m === "instapay" ? (settings.instapay || (ar ? "هيتحدد قريبًا" : "Coming soon"))
                          : m === "vodafone_cash" ? (settings.vodafoneCash || (ar ? "هيتحدد قريبًا" : "Coming soon"))
                          : (ar ? "تدفع للمندوب عند الاستلام." : "Pay the courier on delivery.")}
                      </span>
                    </span>
                  </label>
                ))}
              </div>

              {method && method !== "cod" && (
                <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder={ar ? "رقم عملية التحويل (اختياري)" : "Transfer reference (optional)"} />
              )}

              {error && <div className="flex items-start gap-2 rounded-lg border-2 border-red-300 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={16} className="mt-0.5" />{error}</div>}

              <div className="flex gap-3">
                <button className="btn btn-outline" onClick={() => setStep(1)} disabled={sending}>{ar ? "رجوع" : "Back"}</button>
                <button className="btn btn-primary flex-1" onClick={submit} disabled={sending}>{sending ? (ar ? "جاري تسجيل الطلب…" : "Placing order…") : (ar ? "تأكيد الطلب" : "Place order")}</button>
              </div>
              <p className="flex items-center gap-2 text-xs text-neutral-500"><Lock size={12} />{ar ? "السعر والمخزون بيتأكدوا من قاعدة البيانات وقت الطلب." : "Price and stock are checked against the database when you order."}</p>
          {customerEmail && <p className="text-xs text-neutral-500">{ar ? "الطلب هيتسجل على حساب" : "Ordering as"} <b dir="ltr">{customerEmail}</b></p>}
            </div>
          )}
        </div>
        <aside className="h-fit space-y-3 rounded-xl border bg-neutral-50 p-5 text-sm">
          <ul className="divide-y">{c.lines.map((l) => <li key={l.variantId} className="flex justify-between gap-3 py-2"><span>{l.name} <span className="text-neutral-500">× {l.qty}</span><br /><span className="text-xs text-neutral-500">{l.variant}</span></span><b>{money(l.price * l.qty, lang)}</b></li>)}</ul>
          <div className="flex justify-between"><span>{tr("subtotal", lang)}</span><b>{money(c.subtotal, lang)}</b></div>
          <div className="flex gap-2">
            <input className="input !py-2 text-sm" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder={ar ? "كود الخصم" : "Coupon code"} />
            <button type="button" className="btn btn-outline !px-3 !py-2 text-xs" onClick={applyCoupon} disabled={checking}>{checking ? "…" : (ar ? "تطبيق" : "Apply")}</button>
          </div>
          {couponMsg && <p className={`text-xs font-bold ${coupon ? "text-green-700" : "text-red-700"}`}>{couponMsg}</p>}
          {discount > 0 && <div className="flex justify-between text-green-700"><span>{ar ? "الخصم" : "Discount"}</span><b>-{money(discount, lang)}</b></div>}
          <div className="flex justify-between"><span>{tr("shippingL", lang)}</span><b>{shipping === 0 ? tr("free", lang) : money(shipping, lang)}</b></div>
          <div className="flex justify-between border-t pt-3 text-lg"><b>{tr("total", lang)}</b><b>{money(total, lang)}</b></div>
        </aside>
      </div>
    </div>
  );
}
