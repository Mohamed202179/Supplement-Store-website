"use client";
// Store settings the site reads: shipping price, free-shipping threshold,
// the two transfer handles and the WhatsApp number.
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { useAdminPreviewValues } from "@/components/AdminPreview";
import { adminRpc, type AdminSession } from "@/lib/admin";
import type { Lang } from "@/lib/types";

type Values = Record<string, string>;

const FIELDS: { key: string; ar: string; en: string; hint?: { ar: string; en: string }; dir?: "ltr"; wide?: boolean }[] = [
  { key: "shipping_flat", ar: "سعر الشحن (ج.م)", en: "Shipping price (EGP)", hint: { ar: "اللي بيتحسب على كل طلب. صفحة السلة وصفحة الدفع بيقروا الرقم ده. في نص الشريط أو صفحة الشحن اكتب {flat} وهو بياخد الرقم ده لوحده.", en: "Charged on every order; the cart and the checkout both read this figure. In the announcement bar or the shipping page text write {flat} and it takes this figure." } },
  { key: "free_shipping_from", ar: "شحن مجاني بدءًا من (ج.م)", en: "Free shipping from (EGP)", hint: { ar: "لو مجموع الطلب وصل للرقم ده، الشحن يبقى مجاني. في نص الشريط أو صفحة الشحن اكتب {free} وهو بياخد الرقم ده لوحده.", en: "Orders at or above this get free shipping. In the announcement bar or the shipping page text write {free} and it takes this figure." } },
  { key: "instapay_handle", ar: "إنستا باي", en: "InstaPay handle", hint: { ar: "اللي بيظهر للعميل في صفحة الدفع.", en: "Shown to the customer at checkout." }, dir: "ltr" },
  { key: "vodafone_cash", ar: "فودافون كاش", en: "Vodafone Cash", hint: { ar: "رقم المحفظة اللي العميل بيحوّل عليه.", en: "The wallet number the customer transfers to." }, dir: "ltr" },
  { key: "whatsapp", ar: "رقم واتساب", en: "WhatsApp number", hint: { ar: "بصيغة دولية من غير +، مثال 201012345678.", en: "International format without +, e.g. 201012345678." }, dir: "ltr" },
];

const PAY_TOGGLES = [
  { key: "ui_pay_instapay", ar: "إنستا باي (تحويل)", en: "InstaPay (transfer)" },
  { key: "ui_pay_vodafone_cash", ar: "فودافون كاش (تحويل)", en: "Vodafone Cash (transfer)" },
  { key: "ui_pay_cod", ar: "الدفع عند الاستلام", en: "Cash on delivery" },
];

// أرقام عربية بتتقرا قبل التحقق، بدل ما تتحول لصفر أو تترفض وهي صح.
const normDigits = (t: string) => t
  .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))
  .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
  .replace(/٫/g, ".")
  .replace(/[\s,٬]/g, "");

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [values, setValues] = useState<Values | null>(null);

  useAdminPreviewValues(values as Record<string, string> | null);
  const [busy, setBusy] = useState(false);
  const valuesRef = useRef<Values | null>(null);
  valuesRef.current = values;
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [mode, setMode] = useState<"guest" | "account" | null>(null);
  const [modeBusy, setModeBusy] = useState(false);

  const loadedRef = useRef<Values | null>(null);
  useEffect(() => {
    let live = true;
    adminRpc<Values>("web_admin_settings", {}, session.token, ar)
      .then((v) => { if (live) { loadedRef.current = v || {}; setValues(v || {}); } })
      .catch((e: any) => { if (live) setError(e?.message || "error"); });
    // وضع الشراء: بحساب ولا للزوار. لو ملف 11 لسه ما اتشغّلش، السطر بيختفي.
    adminRpc<string>("web_checkout_mode", {}, session.token, ar)
      .then((m) => { if (live) setMode(m === "account" ? "account" : "guest"); })
      .catch(() => { if (live) setMode(null); });
    return () => { live = false; };
  }, [session.token, ar]);

  function set(key: string, value: string) {
    setSaved(false);
    setValues((v) => ({ ...(v || {}), [key]: value }));
  }

  async function setModeTo(guest: boolean) {
    setModeBusy(true); setError("");
    try {
      const m = await adminRpc<string>("web_admin_set_checkout_mode", { p_guest_allowed: guest }, session.token, ar);
      setMode(m === "account" ? "account" : "guest");
    } catch (e: any) { setError(e?.message || "error"); } finally { setModeBusy(false); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!values) return;
    // تحقق شكلي قبل أي حفظ — رفض بس، من غير اختيار قيمة مكان المالك:
    // شحن سالب أو غير رقمي، رقم محفظة/واتساب شكله مش رقم، أو حساب تحويل
    // فيه مسافات، كلها بتقف هنا بدل ما تتعرض للعميل غلط. الفراغ زي ما هو
    // (دلالته قرار المالك)، والقيم المحفوظة ما بتتغيرش من نفسها.
    const bad = (arMsg: string, enMsg: string) => { setError(ar ? arMsg : enMsg); setSaved(false); };
    for (const key of ["shipping_flat", "free_shipping_from"]) {
      const raw = normDigits((values[key] ?? "").trim());
      if (raw !== "" && (!/^\d+(\.\d+)?$/.test(raw) || Number(raw) < 0)) {
        return bad("أرقام الشحن لازم تكون أرقام صفر أو أكتر — راجع خانات الشحن.", "Shipping figures must be numbers, zero or more — check the shipping fields.");
      }
    }
    const voda = normDigits((values.vodafone_cash ?? "").trim()).replace(/[^0-9+]/g, "");
    if (voda && !/^(\+?20)?0?1[0125][0-9]{8}$/.test(voda)) {
      return bad("رقم فودافون كاش شكله مش رقم موبايل مصري — راجعه قبل الحفظ.", "The Vodafone Cash number does not look like an Egyptian mobile — check it before saving.");
    }
    const insta = (values.instapay_handle ?? "").trim();
    if (insta && (/\s/.test(insta) || insta.length < 3)) {
      return bad("حساب إنستا باي فيه مسافات أو قصير قوي — راجعه قبل الحفظ.", "The InstaPay handle has spaces or is too short — check it before saving.");
    }
    const wa = normDigits((values.whatsapp ?? "").trim()).replace(/[^0-9+]/g, "");
    if (wa && !/^\+?\d{10,15}$/.test(wa)) {
      return bad("رقم واتساب شكله مش رقم دولي صحيح — راجعه قبل الحفظ.", "The WhatsApp number does not look like a valid international number — check it before saving.");
    }
    // إطفاء كل طرق الدفع أو مسح رقم تحويل مفعّل: تأكيد صريح الأول.
    const loaded = loadedRef.current ?? {};
    const wasOn = (k: string) => (loaded[k] ?? "").trim().toLowerCase() === "on";
    const nowOn = (k: string) => (values[k] ?? "").trim().toLowerCase() === "on";
    const allOffNow = PAY_TOGGLES.every((t) => !nowOn(t.key));
    const anyWasOn = PAY_TOGGLES.some((t) => wasOn(t.key));
    const clearedHandle =
      (wasOn("ui_pay_instapay") && (loaded.instapay_handle ?? "").trim() && !insta) ||
      (wasOn("ui_pay_vodafone_cash") && (loaded.vodafone_cash ?? "").trim() && !voda);
    if ((allOffNow && anyWasOn) || clearedHandle) {
      const msg = ar
        ? "كده العميل مش هيلاقي طريقة دفع جاهزة في صفحة الدفع. متأكد إنك عايز تحفظ كده؟"
        : "Customers will have no ready payment method at checkout. Save anyway?";
      if (!confirm(msg)) return;
    }
    // المتغير بس بيتبعت: إعادة كتابة كل المفاتيح من لقطة فتح الشاشة كانت
    // بترجّع إعداد أحدث اتغير من شاشة/تبويب تاني (continue11).
    const payload: Values = {};
    for (const f of FIELDS) {
      if ((values[f.key] ?? "") === (loaded[f.key] ?? "")) continue;
      payload[f.key] = values[f.key] ?? "";
    }
    if ("shipping_flat" in payload) payload.shipping_flat = normDigits(payload.shipping_flat.trim());
    if ("free_shipping_from" in payload) payload.free_shipping_from = normDigits(payload.free_shipping_from.trim());
    if ("whatsapp" in payload && wa) payload.whatsapp = wa.replace(/^\+/, "");
    for (const t of PAY_TOGGLES) {
      const v = (values[t.key] ?? "").trim().toLowerCase() === "on" ? "on" : "off";
      if (v !== ((loaded[t.key] ?? "").trim().toLowerCase() === "on" ? "on" : "off")) payload[t.key] = v;
    }
    if (Object.keys(payload).length === 0) { setSaved(true); return; }
    const snapAtSave = JSON.stringify(values);
    setBusy(true); setError("");
    try {
      await adminRpc("web_admin_settings_save", { p_values: payload }, session.token, ar);
      loadedRef.current = { ...(loadedRef.current ?? {}), ...payload };
      if (JSON.stringify(valuesRef.current) !== snapAtSave) { setSaved(false); setError(ar ? "اتحفظ اللي كان مكتوب وقت ما دوست حفظ، بس فيه تعديلات اتعملت أثناء الحفظ ولسه ما اتحفظتش — دوس حفظ تاني." : "What was on screen when you pressed Save was saved, but edits made during saving are not saved yet — press Save again."); }
      else setSaved(true);
    } catch (e: any) { setError(e?.message || "error"); } finally { setBusy(false); }
  }

  if (!values) {
    return <div className="py-16 text-center text-neutral-400">{error ? <span className="text-red-700">{error}</span> : <Loader2 className="mx-auto animate-spin" />}</div>;
  }

  return (
    <form onSubmit={save} className="max-w-2xl space-y-4">
      <p className="text-sm text-neutral-600">
        {ar ? "الأرقام والبيانات دي هي اللي الموقع بيستخدمها في الشحن وصفحة الدفع." : "The site uses these values for shipping and the checkout page."}
      </p>
      {FIELDS.map((f) => (
        <label key={f.key} className="block rounded-xl border p-4">
          <span className="text-sm font-bold">{ar ? f.ar : f.en}</span>
          <input
            className="input mt-2 w-full"
            dir={f.dir}
            inputMode={f.key === "shipping_flat" || f.key === "free_shipping_from" ? "decimal" : undefined}
            value={values[f.key] ?? ""}
            onChange={(e) => set(f.key, e.target.value)}
            placeholder={f.dir === "ltr" ? "—" : ""}
          />
          {f.hint && <span className="mt-1 block text-xs text-neutral-500">{ar ? f.hint.ar : f.hint.en}</span>}
        </label>
      ))}
      <div className="rounded-xl border p-4">
        <p className="text-sm font-bold">{ar ? "طرق الدفع اللي تظهر للعميل" : "Payment methods shown to the customer"}</p>
        <p className="mt-1 text-xs text-neutral-500">
          {ar ? "أي طريقة مش مفعّلة مش بتظهر في صفحة الدفع خالص. لو كلهم مقفولين، الصفحة بتقول للعميل يكلّمك على واتساب."
              : "A method that is off does not appear at checkout at all. If all are off, the page asks the customer to message you on WhatsApp."}
        </p>
        <div className="mt-3 space-y-2">
          {PAY_TOGGLES.map((t) => (
            <label key={t.key} className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <span className="text-sm font-bold">{ar ? t.ar : t.en}</span>
              <input type="checkbox" className="h-5 w-5" checked={(values[t.key] ?? "").trim().toLowerCase() === "on"}
                onChange={(e) => set(t.key, e.target.checked ? "on" : "off")} />
            </label>
          ))}
        </div>
      </div>
      {mode && (
        <div className="rounded-xl border p-4">
          <p className="text-sm font-bold">{ar ? "الشراء من الموقع" : "Buying on the site"}</p>
          <p className="mt-1 text-xs text-neutral-500">
            {ar ? "حساب إجباري: العميل لازم يعمل حساب ويسجل دخول قبل ما يطلب. زوار مسموح: أي حد يطلب من غير حساب."
                : "Account required: a customer must register and sign in before ordering. Guests allowed: anyone can order without an account."}
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={modeBusy} onClick={() => setModeTo(false)}
              className={`btn ${mode === "account" ? "btn-primary" : "btn-outline"}`}>{ar ? "حساب إجباري" : "Account required"}</button>
            <button type="button" disabled={modeBusy} onClick={() => setModeTo(true)}
              className={`btn ${mode === "guest" ? "btn-primary" : "btn-outline"}`}>{ar ? "زوار مسموح" : "Guests allowed"}</button>
          </div>
        </div>
      )}
      {error && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{error}</p>}
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" disabled={busy}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
        {saved && <span className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتحفظ" : "Saved"}</span>}
      </div>
    </form>
  );
}

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "إعدادات المتجر" : "Store settings"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
