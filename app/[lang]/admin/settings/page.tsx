"use client";
// Store settings the site reads: shipping price, free-shipping threshold,
// the two transfer handles and the WhatsApp number.
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, type AdminSession } from "@/lib/admin";
import type { Lang } from "@/lib/types";

type Values = Record<string, string>;

const FIELDS: { key: string; ar: string; en: string; hint?: { ar: string; en: string }; dir?: "ltr"; wide?: boolean }[] = [
  { key: "shipping_flat", ar: "سعر الشحن (ج.م)", en: "Shipping price (EGP)", hint: { ar: "اللي بيتحسب على كل طلب.", en: "Charged on every order." } },
  { key: "free_shipping_from", ar: "شحن مجاني بدءًا من (ج.م)", en: "Free shipping from (EGP)", hint: { ar: "لو مجموع الطلب أكبر من الرقم ده، الشحن يبقى مجاني.", en: "Orders at or above this get free shipping." } },
  { key: "instapay_handle", ar: "إنستا باي", en: "InstaPay handle", hint: { ar: "اللي بيظهر للعميل في صفحة الدفع.", en: "Shown to the customer at checkout." }, dir: "ltr" },
  { key: "vodafone_cash", ar: "فودافون كاش", en: "Vodafone Cash", hint: { ar: "رقم المحفظة اللي العميل بيحوّل عليه.", en: "The wallet number the customer transfers to." }, dir: "ltr" },
  { key: "whatsapp", ar: "رقم واتساب", en: "WhatsApp number", hint: { ar: "بصيغة دولية من غير +، مثال 201012345678.", en: "International format without +, e.g. 201012345678." }, dir: "ltr" },
];

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [values, setValues] = useState<Values | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let live = true;
    adminRpc<Values>("web_admin_settings", {}, session.token, ar)
      .then((v) => { if (live) setValues(v || {}); })
      .catch((e: any) => { if (live) setError(e?.message || "error"); });
    return () => { live = false; };
  }, [session.token, ar]);

  function set(key: string, value: string) {
    setSaved(false);
    setValues((v) => ({ ...(v || {}), [key]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!values) return;
    setBusy(true); setError("");
    try {
      const payload: Values = {};
      for (const f of FIELDS) payload[f.key] = values[f.key] ?? "";
      await adminRpc("web_admin_settings_save", { p_values: payload }, session.token, ar);
      setSaved(true);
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
