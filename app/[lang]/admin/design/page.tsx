"use client";
// الخط: ليستة قصيرة من خطوط عربية بتتحمّل مع الموقع نفسه (مفيش طلب لجوجل من متصفح الزائر).
// الاختيار بيتحفظ في الإعدادات وبيتطبّق على الموقع كله.
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import AdminShell from "@/components/AdminShell";
import { useAdminPreviewValues } from "@/components/AdminPreview";
import { adminRpc, dbNotReadyMessage, isMissingFn, type AdminSession } from "@/lib/admin";
import { isSiteFont, SITE_FONTS, type SiteFont } from "@/lib/fonts";
import { Banner, ErrorLine, Loading, SavedLine } from "@/components/AdminUI";
import type { Lang } from "@/lib/types";
import { altFontVars } from "@/components/AltFontVars";

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [font, setFont] = useState<SiteFont | null>(null);

  useAdminPreviewValues(font ? { font_family: font } : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [saved, setSaved] = useState(false);
  const fontRef = useRef<SiteFont | null>(null);
  fontRef.current = font;

  useEffect(() => {
    let live = true;
    // القفل بيفضل شغال طول إعادة المحاولة لحد ما القراءة تنجح فعلًا،
    // عشان حفظ سريع ما يكتبش الافتراضي فوق المحفوظ.
    adminRpc<Record<string, string>>("web_admin_settings", {}, session.token, ar)
      .then((v) => { if (live) { setLoadFailed(false); setMissing(false); setError(""); setFont(isSiteFont((v?.font_family ?? "").trim()) ? ((v.font_family).trim() as SiteFont) : "cairo"); } })
      .catch((e) => {
        if (!live) return;
        setLoadFailed(true);
        // الملف ناقص فعلًا = بانر الـ SQL. أي سبب تاني (جلسة، صلاحية، خطأ من الدالة)
        // بيتعرض زي ما هو بدل ما يتلبّس على إنه ملف ناقص.
        setMissing(isMissingFn(e));
        if (!isMissingFn(e)) setError(e?.message || "error");
        setFont("cairo");
      });
    return () => { live = false; };
  }, [session.token, ar, retry]);

  async function save() {
    if (!font || loadFailed) return;
    const snapAtSave = font;
    setBusy(true); setError(""); setSaved(false);
    try {
      await adminRpc("web_admin_settings_save", { p_values: { font_family: snapAtSave } }, session.token, ar);
      if (fontRef.current !== snapAtSave) { setSaved(false); setError(ar ? "اتحفظ الخط اللي كان مختار وقت ما دوست حفظ، بس اختيارك اتغير أثناء الحفظ ولسه ما اتحفظش — دوس حفظ تاني." : "The font selected when you pressed Save was saved, but your choice changed during saving and is not saved yet — press Save again."); }
      else setSaved(true);
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(false); }
  }

  if (!font) return <Loading />;

  return (
    <div className={`max-w-2xl space-y-4 ${altFontVars}`}>
      {missing && <Banner>{dbNotReadyMessage(ar)}</Banner>}
      {loadFailed && (
        <Banner>
          {ar ? "مش قادرين نحمّل الخط المحفوظ، فالتغيير والحفظ مقفولين عشان ما يمسحوش اختيارك. " : "Could not load the saved font, so changing and saving are locked. "}
          <button type="button" className="font-bold underline" onClick={() => setRetry((n) => n + 1)}>{ar ? "حاول تاني" : "Try again"}</button>
        </Banner>
      )}
      <p className="text-sm text-neutral-600">
        {ar
          ? "الخط بيطبّق على الموقع كله. الأربعة بيقروا عربي وإنجليزي كويس، والخطوط نفسها محمّلة مع الموقع مش من جوجل."
          : "The font applies to the whole site. All four read Arabic and English well, and the files ship with the site rather than loading from Google."}
      </p>
      <div className="space-y-2">
        {SITE_FONTS.map((f) => (
          <label key={f.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${font === f.id ? "border-brand-600 bg-brand-50" : ""}`}>
            <input type="radio" name="font" disabled={loadFailed} checked={font === f.id} onChange={() => { setFont(f.id); setSaved(false); }} />
            <span className="flex-1">
              <span className="block text-sm font-black">{ar ? f.ar : f.en}</span>
              <span className="mt-1 block text-lg" style={{ fontFamily: `var(${f.cssVar})` }}>{f.sample}</span>
            </span>
          </label>
        ))}
      </div>
      {error && <ErrorLine>{error}</ErrorLine>}
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" onClick={save} disabled={busy || loadFailed}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
        {saved && <SavedLine ar={ar} />}
      </div>
      <p className="text-xs text-neutral-500">
        {ar ? "الألوان واللوجو في شاشة «محتوى الرئيسية»." : "Colours and the logo are on the Home content screen."}
      </p>
    </div>
  );
}

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "الخط" : "Font"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
