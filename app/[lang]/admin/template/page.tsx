"use client";
// نصوص وبيانات القالب: اسم المتجر، الوصف، التليفون، الإيميل، إنستجرام، العنوان،
// المواعيد، سطر الحقوق في الفوتر، الجمل الأربعة تحت الهيرو، وبلوك الواتساب.
// كل حقل فاضي بيرجع للقيمة المدمجة في الكود، فالموقع عمره ما يبقى فاضي.
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { useAdminPreviewValues } from "@/components/AdminPreview";
import { adminRpc, type AdminSession } from "@/lib/admin";
import type { Lang } from "@/lib/types";
import { branchesDifferingFromStore } from "@/lib/hours";
import type { SiteBranch } from "@/lib/branches";

type Values = Record<string, string>;

type Field = { key: string; ar: string; en: string; dir?: "ltr"; hintAr?: string; hintEn?: string };
type Group = { titleAr: string; titleEn: string; fields: Field[] };

const GROUPS: Group[] = [
  {
    titleAr: "بيانات المتجر",
    titleEn: "Store details",
    fields: [
      { key: "store_name_ar", ar: "اسم المتجر — عربي", en: "Store name — Arabic" },
      { key: "store_name_en", ar: "اسم المتجر — إنجليزي", en: "Store name — English" },
      { key: "tagline_ar", ar: "الوصف القصير — عربي", en: "Tagline — Arabic", hintAr: "السطر اللي تحت الاسم في الفوتر.", hintEn: "The line under the name in the footer." },
      { key: "tagline_en", ar: "الوصف القصير — إنجليزي", en: "Tagline — English" },
      { key: "phone", ar: "التليفون", en: "Phone", dir: "ltr" },
      { key: "whatsapp", ar: "رقم واتساب", en: "WhatsApp number", dir: "ltr", hintAr: "نفس الرقم اللي بيتبني منه لينك واتساب في كل الموقع. بصيغة دولية من غير +، مثال 201012345678.", hintEn: "The number every WhatsApp link on the site is built from. International format without +, e.g. 201012345678." },
      { key: "email", ar: "الإيميل", en: "Email", dir: "ltr" },
      { key: "instagram", ar: "إنستجرام", en: "Instagram", dir: "ltr", hintAr: "اسم الحساب من غير @.", hintEn: "Account name without the @." },
      { key: "address_ar", ar: "العنوان — عربي", en: "Address — Arabic" },
      { key: "address_en", ar: "العنوان — إنجليزي", en: "Address — English" },
      { key: "hours_ar", ar: "المواعيد — عربي", en: "Hours — Arabic" },
      { key: "hours_en", ar: "المواعيد — إنجليزي", en: "Hours — English" },
      { key: "footer_note_ar", ar: "سطر الحقوق في الفوتر — عربي", en: "Footer note — Arabic", hintAr: "سيبه فاضي ويظهر «جميع الحقوق محفوظة».", hintEn: "Leave empty for “All rights reserved”." },
      { key: "footer_note_en", ar: "سطر الحقوق في الفوتر — إنجليزي", en: "Footer note — English" },
    ],
  },
  {
    titleAr: "الجمل الأربعة تحت الهيرو",
    titleEn: "The four lines under the hero",
    fields: [
      { key: "trust_1_ar", ar: "١ — عربي", en: "1 — Arabic" },
      { key: "trust_1_en", ar: "١ — إنجليزي", en: "1 — English" },
      { key: "trust_2_ar", ar: "٢ — عربي", en: "2 — Arabic" },
      { key: "trust_2_en", ar: "٢ — إنجليزي", en: "2 — English" },
      { key: "trust_3_ar", ar: "٣ — عربي", en: "3 — Arabic" },
      { key: "trust_3_en", ar: "٣ — إنجليزي", en: "3 — English" },
      { key: "trust_4_ar", ar: "٤ — عربي", en: "4 — Arabic" },
      { key: "trust_4_en", ar: "٤ — إنجليزي", en: "4 — English" },
    ],
  },
  {
    titleAr: "الجمل الأربعة اللي فوق الفوتر",
    titleEn: "The four lines above the footer",
    fields: [
      { key: "footer_trust_1_ar", ar: "١ — عربي", en: "1 — Arabic" },
      { key: "footer_trust_1_en", ar: "١ — إنجليزي", en: "1 — English" },
      { key: "footer_trust_2_ar", ar: "٢ — عربي", en: "2 — Arabic" },
      { key: "footer_trust_2_en", ar: "٢ — إنجليزي", en: "2 — English" },
      { key: "footer_trust_3_ar", ar: "٣ — عربي", en: "3 — Arabic" },
      { key: "footer_trust_3_en", ar: "٣ — إنجليزي", en: "3 — English" },
      { key: "footer_trust_4_ar", ar: "٤ — عربي", en: "4 — Arabic" },
      { key: "footer_trust_4_en", ar: "٤ — إنجليزي", en: "4 — English" },
    ],
  },
  {
    titleAr: "بلوك «مش عارف تبدأ منين؟»",
    titleEn: "The “not sure where to start” block",
    fields: [
      { key: "cta_title_ar", ar: "العنوان — عربي", en: "Title — Arabic" },
      { key: "cta_title_en", ar: "العنوان — إنجليزي", en: "Title — English" },
      { key: "cta_text_ar", ar: "النص — عربي", en: "Text — Arabic" },
      { key: "cta_text_en", ar: "النص — إنجليزي", en: "Text — English" },
    ],
  },
];

const ALL_KEYS = GROUPS.flatMap((g) => g.fields.map((f) => f.key));

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [values, setValues] = useState<Values | null>(null);
  const valuesRef = useRef<Values | null>(null);
  valuesRef.current = values;

  useAdminPreviewValues(values as Record<string, string> | null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  // القاعدة لسه محتاجة sql/16: بنحفظ باقي البيانات ونقول له يشغّل الملف.
  const [needsSql16, setNeedsSql16] = useState(false);
  // فروع المتجر: بنستخدمها بس عشان نقول له سطر المواعيد جايب منين.
  const [branches, setBranches] = useState<SiteBranch[]>([]);
  const loadedRef = useRef<Values>({});

  useEffect(() => {
    let live = true;
    adminRpc<SiteBranch[]>("web_admin_branches", {}, session.token, ar)
      .then((v) => { if (live) setBranches(Array.isArray(v) ? v : []); })
      .catch(() => { if (live) setBranches([]); });
    adminRpc<Values>("web_admin_settings", {}, session.token, ar)
      .then((v) => { if (live) { loadedRef.current = v || {}; setValues(v || {}); } })
      .catch((e: any) => { if (live) setError(e?.message || "error"); });
    return () => { live = false; };
  }, [session.token, ar]);

  function set(key: string, value: string) {
    setSaved(false);
    setValues((v) => ({ ...(v || {}), [key]: value }));
  }

  async function save() {
    if (!values) return;
    // المتغير بس بيتبعت، وتحقق التواصل على المتغير بس (قيمة قديمة ما
    // لمسهاش ما تحبسش الحفظ) — نفس تحقق شاشة الإعدادات (continue11).
    const loaded = loadedRef.current;
    const changed = (k: string) => (values[k] ?? "") !== (loaded[k] ?? "");
    const normDigits = (t: string) => t
      .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))
      .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0));
    const bad = (arMsg: string, enMsg: string) => { setError(ar ? arMsg : enMsg); setSaved(false); };
    if (changed("whatsapp")) {
      const wa = normDigits((values.whatsapp ?? "").trim()).replace(/[^0-9+]/g, "");
      if (wa && !/^\+?\d{10,15}$/.test(wa)) return bad("رقم واتساب شكله مش رقم دولي صحيح — راجعه قبل الحفظ.", "The WhatsApp number does not look like a valid international number — check it before saving.");
    }
    if (changed("phone")) {
      const ph = normDigits((values.phone ?? "").trim()).replace(/[^0-9+]/g, "");
      if (ph && !/^\+?\d{8,15}$/.test(ph)) return bad("رقم التليفون شكله مش رقم صحيح — راجعه قبل الحفظ.", "The phone number does not look valid — check it before saving.");
    }
    if (changed("email")) {
      const em = (values.email ?? "").trim();
      if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return bad("الإيميل شكله مش صحيح — راجعه قبل الحفظ.", "The email does not look valid — check it before saving.");
    }
    if (changed("instagram")) {
      const ig = (values.instagram ?? "").trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/\/$/, "");
      if (ig && !/^[A-Za-z0-9._]+$/.test(ig)) return bad("اسم إنستجرام فيه حروف مش مسموحة — اكتبه من غير @ ومن غير مسافات.", "The Instagram name has invalid characters — write it without @ or spaces.");
    }
    const snapAtSave = JSON.stringify(values);
    const payload: Values = {};
    for (const k of ALL_KEYS) if (changed(k)) payload[k] = values[k] ?? "";
    if ("whatsapp" in payload) {
      const wa = normDigits(payload.whatsapp.trim()).replace(/[^0-9+]/g, "");
      if (wa) payload.whatsapp = wa.replace(/^\+/, "");
    }
    if ("phone" in payload) payload.phone = normDigits(payload.phone.trim());
    if (Object.keys(payload).length === 0) { setSaved(true); return; }
    setBusy(true); setError("");
    try {
      try {
        await adminRpc("web_admin_settings_save", { p_values: payload }, session.token, ar);
        setNeedsSql16(false);
        loadedRef.current = { ...loaded, ...payload };
      } catch (e: any) {
        if (String(e?.message || "").indexOf("مفتاح غير معروف") < 0) throw e;
        // مفاتيح «الجمل اللي فوق الفوتر» لسه مش مفعّلة: بنحفظ الباقي بدل ما الحفظ كله يفشل.
        const rest: Values = {};
        for (const k of Object.keys(payload)) if (!k.startsWith("footer_trust_")) rest[k] = payload[k];
        if (Object.keys(rest).length > 0) await adminRpc("web_admin_settings_save", { p_values: rest }, session.token, ar);
        loadedRef.current = { ...loaded, ...rest };
        setNeedsSql16(true);
      }
      if (JSON.stringify(valuesRef.current) !== snapAtSave) { setSaved(false); setError(ar ? "اتحفظ اللي كان مكتوب وقت ما دوست حفظ، بس فيه تعديلات اتعملت أثناء الحفظ ولسه ما اتحفظتش — دوس حفظ تاني." : "What was on screen when you pressed Save was saved, but edits made during saving are not saved yet — press Save again."); }
      else setSaved(true);
    } catch (e: any) {
      const msg = String(e?.message || "error");
      setError(msg.indexOf("مفتاح غير معروف") >= 0
        ? (ar ? "الحقول دي لسه مش مفعّلة في قاعدة البيانات. لازم ملف sql/12_web_template_text.sql يتشغّل مرة واحدة الأول." : "These fields are not enabled in the database yet. Run sql/12_web_template_text.sql once first.")
        : msg);
    } finally { setBusy(false); }
  }

  if (!values) {
    return <div className="py-16 text-center text-neutral-400">{error ? <span className="text-red-700">{error}</span> : <Loader2 className="mx-auto animate-spin" />}</div>;
  }

  // الرقمين بيتقارنوا بعد شيل أي حاجة مش رقم، عشان «+20 109…» و«20109…» ما يبقوش تعارض وهمي.
  const digits = (v?: string) => (v ?? "").replace(/\D/g, "");
  const hoursDiffs = branchesDifferingFromStore(
    { ar: values.hours_ar ?? "", en: values.hours_en ?? "" }, branches,
  );
  const numbersDiffer =
    digits(values.phone) !== "" && digits(values.whatsapp) !== "" && digits(values.phone) !== digits(values.whatsapp);

  return (
    <div className="max-w-3xl space-y-4">
      <p className="text-sm text-neutral-600">
        {ar ? "أي خانة تسيبها فاضية، الموقع بيستخدم النص الحالي. النصوص واللينكات والصور بس؛ الشكل والخطوط ثابتين."
            : "Anything you leave empty keeps the current text. Text, links and images only; layout and fonts stay fixed."}
      </p>
      {GROUPS.map((g) => (
        <section key={g.titleAr} className="rounded-xl border p-5">
          <h2 className="mb-3 text-sm font-black text-brand-700">{ar ? g.titleAr : g.titleEn}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {g.fields.map((f) => (
              <label key={f.key} className="block">
                <span className="text-xs font-bold text-neutral-700">{ar ? f.ar : f.en}</span>
                <input
                  className="input mt-1 w-full"
                  dir={f.dir}
                  value={values[f.key] ?? ""}
                  onChange={(e) => set(f.key, e.target.value)}
                />
                {(ar ? f.hintAr : f.hintEn) && <span className="mt-1 block text-[11px] text-neutral-500">{ar ? f.hintAr : f.hintEn}</span>}
              </label>
            ))}
          </div>
          {g.titleAr === "بيانات المتجر" && hoursDiffs.length > 0 && (
            <p className="mt-2 text-[11px] font-bold text-amber-700">
              {ar
                ? `مواعيد الفروع مختلفة عن مواعيد المتجر: ${hoursDiffs.map((d) => `«${d.ar || d.en}» ${d.hours.ar || d.hours.en}`).join("، ")} — والمتجر «${(values.hours_ar ?? "").trim() || (values.hours_en ?? "").trim()}». سطر الفوتر وصفحة التواصل بياخد مواعيد المتجر، فصحّح الفروع لو هي الغلط.`
                : `Branch hours differ from the store hours: ${hoursDiffs.map((d) => `“${d.en || d.ar}” ${d.hours.en || d.hours.ar}`).join(", ")} — store “${(values.hours_en ?? "").trim() || (values.hours_ar ?? "").trim()}”. The footer and contact line use the store hours, so fix the branches if they are the wrong side.`}
            </p>
          )}
          {numbersDiffer && g.titleAr === "بيانات المتجر" && (
            <p className="mt-2 text-[11px] font-bold text-amber-700">
              {ar
                ? `الرقمين مختلفين: التليفون «${values.phone}» وواتساب «${values.whatsapp}». الزائر هيشوف رقم في الفوتر وصفحة التواصل ورقم تاني في زرار واتساب.`
                : `The two numbers differ: phone “${values.phone}” and WhatsApp “${values.whatsapp}”. Visitors will see one number in the footer and contact page and another on the WhatsApp button.`}
            </p>
          )}
          {needsSql16 && g.titleAr.indexOf("فوق الفوتر") >= 0 && (
            <p className="mt-2 text-[11px] font-bold text-amber-700">
              {ar ? "فيه مفاتيح لسه مش مفعّلة في قاعدة البيانات — باقي البيانات اتحفظت. شغّل ملفات sql/16 و sql/17 مرة واحدة (اللي لسه ما اتشغّلش منهم)." : "Some keys are not enabled in the database yet; the rest was saved. Run sql/16 and sql/17 once (whichever has not run yet)."}
            </p>
          )}
        </section>
      ))}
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
    <AdminShell lang={lang} title={ar ? "بيانات المتجر" : "Store details"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
