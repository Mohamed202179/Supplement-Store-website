"use client";
// نصوص الموقع: كل جملة وزر وعنوان في الواجهة، مقسّمة مجموعات.
// أي خانة تسيبها فاضية، الموقع بيستخدم النص الافتراضي المكتوب في الكود.
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import AdminShell from "@/components/AdminShell";
import { useAdminPreviewValues } from "@/components/AdminPreview";
import { adminRpc, dbNotReadyMessage, isMissingFn, type AdminSession } from "@/lib/admin";
import { DEFAULTS } from "@/lib/i18n";
import { TEXT_GROUPS } from "@/lib/textRegistry";
import { retokenizeShipping, type ShippingNumbers } from "@/lib/shipping";
import { Banner, Card, ErrorLine, Loading, SavedLine } from "@/components/AdminUI";
import type { Lang } from "@/lib/types";

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [values, setValues] = useState<Record<string, string> | null>(null);

  useAdminPreviewValues(values);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const valuesRef = useRef<Record<string, string> | null>(null);
  valuesRef.current = values;
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const loadedRef = useRef<Record<string, string>>({});

  useEffect(() => {
    let live = true;
    adminRpc<Record<string, string>>("web_admin_settings", {}, session.token, ar)
      .then((v) => { if (live) { loadedRef.current = v || {}; setValues(v || {}); } })
      .catch((e: any) => {
        if (!live) return;
        // مفيش جدول إعدادات في قاعدة البيانات: بنعرض النصوص الحالية بدل شاشة فاضية.
        setMissing(isMissingFn(e));
        if (isMissingFn(e)) setValues({});
        else setError(e?.message || "error");
      });
    return () => { live = false; };
  }, [session.token, ar]);

  function set(key: string, value: string) {
    setSaved(false);
    setValues((v) => ({ ...(v || {}), [key]: value }));
  }

  async function save() {
    if (!values) return;
    const snapAtSave = JSON.stringify(values);
    setBusy(true); setError(""); setSaved(false);
    try {
      const payload: Record<string, string> = {};
      // أرقام الشحن من نفس الخريطة، عشان جملة فيها رقم بين قوسين ترجع رمزها
      // ومتتخزنش كرقم متجمّد.
      const toNum = (v: string | undefined) => {
        const raw = String(v ?? "").trim();
        const n = Number(raw.replace(/[^\d.]/g, ""));
        return raw !== "" && Number.isFinite(n) ? n : 0;
      };
      const ship: ShippingNumbers = {
        shippingFlat: toNum(values.shipping_flat),
        freeFrom: toNum(values.free_shipping_from),
      };
      // المتغير بس (مقارنة الخام قبل retokenize): حفظ نص واحد ما يرجّعش
      // نصوص أحدث اتعدلت من تبويب تاني (continue11).
      for (const g of TEXT_GROUPS) {
        for (const k of g.keys) {
          for (const lng of ["ar", "en"] as const) {
            const key = `ui_${k}_${lng}`;
            if ((values[key] ?? "") !== (loadedRef.current[key] ?? "")) {
              payload[key] = retokenizeShipping(values[key] ?? "", ship);
            }
          }
        }
      }
      if (Object.keys(payload).length > 0) {
        await adminRpc("web_admin_settings_save", { p_values: payload }, session.token, ar);
        loadedRef.current = { ...loadedRef.current, ...payload };
      }
      if (JSON.stringify(valuesRef.current) !== snapAtSave) { setSaved(false); setError(ar ? "اتحفظ اللي كان مكتوب وقت ما دوست حفظ، بس فيه تعديلات اتعملت أثناء الحفظ ولسه ما اتحفظتش — دوس حفظ تاني." : "What was on screen when you pressed Save was saved, but edits made during saving are not saved yet — press Save again."); }
      else setSaved(true);
    } catch (e: any) {
      const msg = String(e?.message || "error");
      setError(msg.indexOf("غير معروف") >= 0
        ? (ar ? "الحقول دي لسه مش مفعّلة في قاعدة البيانات. لازم ملف sql/13_web_site_editable.sql يتشغّل مرة واحدة الأول." : "These fields are not enabled in the database yet. Run sql/13_web_site_editable.sql once first.")
        : msg);
    } finally { setBusy(false); }
  }

  if (!values) return <Loading error={error} />;

  return (
    <div className="max-w-4xl space-y-4">
      {missing && <Banner>{dbNotReadyMessage(ar)}</Banner>}
      <p className="text-sm text-neutral-600">
        {ar
          ? "دي كل الجمل الثابتة في الموقع. الخانة الفاضية بترجع للنص اللي في الكود، ومكتوب جنبها النص الحالي."
          : "Every fixed string on the site. An empty field falls back to the built-in text shown underneath."}
      </p>
      {TEXT_GROUPS.map((g) => (
        <Card key={g.titleAr} title={ar ? g.titleAr : g.titleEn}>
          <div className="grid gap-3 sm:grid-cols-2">
            {g.keys.map((k) => (
              <div key={k} className="space-y-1">
                <label className="block">
                  <span className="text-[11px] font-bold text-neutral-500">{ar ? "عربي" : "Arabic"}</span>
                  <input
                    className="input mt-1 w-full"
                    value={values[`ui_${k}_ar`] ?? ""}
                    placeholder={DEFAULTS[k].ar}
                    onChange={(e) => set(`ui_${k}_ar`, e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-bold text-neutral-500">{ar ? "إنجليزي" : "English"}</span>
                  <input
                    className="input mt-1 w-full"
                    dir="ltr"
                    value={values[`ui_${k}_en`] ?? ""}
                    placeholder={DEFAULTS[k].en}
                    onChange={(e) => set(`ui_${k}_en`, e.target.value)}
                  />
                </label>
              </div>
            ))}
          </div>
        </Card>
      ))}
      {error && <ErrorLine>{error}</ErrorLine>}
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
        {saved && <SavedLine ar={ar} />}
      </div>
    </div>
  );
}

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "نصوص الموقع" : "Site texts"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
