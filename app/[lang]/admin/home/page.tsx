"use client";
// Home page content: hero, announcement bar, the three figures, logo and brand colours.
// Empty text falls back to the built-in copy; an empty figure number drops that figure.
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, Check, Loader2, Trash2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, type AdminSession } from "@/lib/admin";
import type { Lang } from "@/lib/types";

type Values = Record<string, string>;

const COLORS: { key: string; ar: string; en: string }[] = [
  { key: "color_500", ar: "اللون الأساسي", en: "Primary" },
  { key: "color_600", ar: "الأساسي الغامق", en: "Primary dark" },
  { key: "color_dark", ar: "الغامق (الهيدر)", en: "Dark (header)" },
  { key: "color_accent", ar: "لون التمييز", en: "Accent" },
  { key: "color_50", ar: "الخلفية الفاتحة", en: "Soft background" },
];

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border p-5">
      <h2 className="mb-3 text-sm font-black text-brand-700">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, value, onChange, area, dir, hint }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; dir?: "ltr"; hint?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-neutral-700">{label}</span>
      {area ? (
        <textarea className="input mt-1 min-h-[90px] w-full" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="input mt-1 w-full" dir={dir} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && <span className="mt-1 block text-[11px] text-neutral-500">{hint}</span>}
    </label>
  );
}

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

  async function save() {
    if (!values) return;
    setBusy(true); setError("");
    try {
      const payload: Values = {};
      for (const k of [
        "hero_title_ar", "hero_title_en", "hero_text_ar", "hero_text_en", "announce_ar", "announce_en",
        "stat_1_value", "stat_1_suffix_ar", "stat_1_suffix_en", "stat_1_label_ar", "stat_1_label_en",
        "stat_2_value", "stat_2_suffix_ar", "stat_2_suffix_en", "stat_2_label_ar", "stat_2_label_en",
        "stat_3_value", "stat_3_suffix_ar", "stat_3_suffix_en", "stat_3_label_ar", "stat_3_label_en",
        "logo_url", "color_50", "color_500", "color_600", "color_dark", "color_accent",
      ]) payload[k] = values[k] ?? "";
      await adminRpc("web_admin_settings_save", { p_values: payload }, session.token, ar);
      setSaved(true);
    } catch (e: any) { setError(e?.message || "error"); } finally { setBusy(false); }
  }

  if (!values) {
    return <div className="py-16 text-center text-neutral-400">{error ? <span className="text-red-700">{error}</span> : <Loader2 className="mx-auto animate-spin" />}</div>;
  }

  return (
    <div className="max-w-3xl space-y-4">
      <Card title={ar ? "أول حاجة بيشوفها العميل (الهيرو)" : "The hero"}>
        <Field label={ar ? "العنوان — عربي" : "Headline — Arabic"} value={values.hero_title_ar ?? ""} onChange={(v) => set("hero_title_ar", v)} />
        <Field label={ar ? "العنوان — إنجليزي" : "Headline — English"} value={values.hero_title_en ?? ""} onChange={(v) => set("hero_title_en", v)} />
        <Field label={ar ? "النص — عربي" : "Subtext — Arabic"} area value={values.hero_text_ar ?? ""} onChange={(v) => set("hero_text_ar", v)} />
        <Field label={ar ? "النص — إنجليزي" : "Subtext — English"} area value={values.hero_text_en ?? ""} onChange={(v) => set("hero_text_en", v)} />
      </Card>

      <Card title={ar ? "الشريط المتحرك فوق" : "Announcement bar"}>
        <Field label={ar ? "عربي" : "Arabic"} value={values.announce_ar ?? ""} onChange={(v) => set("announce_ar", v)} hint={ar ? "سيبه فاضي لو مش عايزه." : "Leave empty to hide it."} />
        <Field label={ar ? "إنجليزي" : "English"} value={values.announce_en ?? ""} onChange={(v) => set("announce_en", v)} />
      </Card>

      <Card title={ar ? "الأرقام (٣ أرقام تحت بعض)" : "The three figures"}>
        <p className="text-xs text-neutral-500">{ar ? "امسح الرقم لو مش عايز الرقم ده يظهر." : "Clear a number to drop that figure."}</p>
        {[1, 2, 3].map((i) => (
          <div key={i} className="rounded-lg bg-neutral-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-black">{ar ? `الرقم ${i}` : `Figure ${i}`}</span>
              <button type="button" className="text-xs text-neutral-500 hover:text-red-700" onClick={() => set(`stat_${i}_value`, "")}>
                <Trash2 size={13} className="inline" /> {ar ? "مسح" : "Clear"}
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <Field label={ar ? "الرقم" : "Number"} dir="ltr" value={values[`stat_${i}_value`] ?? ""} onChange={(v) => set(`stat_${i}_value`, v)} hint={ar ? "مثال: 50000 أو 4.8" : "e.g. 50000 or 4.8"} />
              <Field label={ar ? "بعد الرقم (عربي)" : "Suffix (ar)"} value={values[`stat_${i}_suffix_ar`] ?? ""} onChange={(v) => set(`stat_${i}_suffix_ar`, v)} hint="+ / ساعة" />
              <Field label={ar ? "بعد الرقم (إنجليزي)" : "Suffix (en)"} value={values[`stat_${i}_suffix_en`] ?? ""} onChange={(v) => set(`stat_${i}_suffix_en`, v)} hint="+ / h" />
              <Field label={ar ? "الوصف (عربي)" : "Label (ar)"} value={values[`stat_${i}_label_ar`] ?? ""} onChange={(v) => set(`stat_${i}_label_ar`, v)} />
              <Field label={ar ? "الوصف (إنجليزي)" : "Label (en)"} value={values[`stat_${i}_label_en`] ?? ""} onChange={(v) => set(`stat_${i}_label_en`, v)} />
            </div>
          </div>
        ))}
      </Card>

      <Card title={ar ? "اللوجو" : "Logo"}>
        <Field label={ar ? "لينك صورة اللوجو" : "Logo image URL"} dir="ltr" value={values.logo_url ?? ""} onChange={(v) => set("logo_url", v)}
          hint={ar ? "سيبه فاضي لاستخدام اللوجو الحالي. لازم يبدأ بـ https:// أو /" : "Leave empty to keep the current logo. Must start with https:// or /"} />
        {(values.logo_url ?? "").trim() !== "" && (
          <div className="rounded-lg bg-brand-darker p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={values.logo_url} alt="logo" className="h-8 w-auto" />
          </div>
        )}
      </Card>

      <Card title={ar ? "ألوان البراند" : "Brand colours"}>
        <p className="text-xs text-neutral-500">{ar ? "سيبه فاضي لاستخدام اللون الحالي. لازم HEX زي #3532c7." : "Leave empty to keep the current colour. HEX only, e.g. #3532c7."}</p>
        {COLORS.map((c) => (
          <div key={c.key} className="flex items-center gap-3">
            <input type="color" className="h-9 w-12 cursor-pointer rounded border" value={(values[c.key] || "#3532c7").slice(0, 7)}
              onChange={(e) => set(c.key, e.target.value)} />
            <span className="w-32 text-xs font-bold">{ar ? c.ar : c.en}</span>
            <input className="input w-40 font-mono text-xs" dir="ltr" value={values[c.key] ?? ""} placeholder="#3532c7" onChange={(e) => set(c.key, e.target.value)} />
          </div>
        ))}
      </Card>

      {error && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{error}</p>}
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
        {saved && <span className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتحفظ" : "Saved"}</span>}
      </div>
    </div>
  );
}

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "الصفحة الرئيسية" : "Home page"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
