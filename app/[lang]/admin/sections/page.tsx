"use client";
// ترتيب أقسام الصفحة الرئيسية وظهورها: نفس الأقسام اللي في الموقع، والترتيب الافتراضي
// هو ترتيب الموقع الحالي بالظبط. السهمين بيغيّروا الترتيب، والمفتاح بيخفي القسم.
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, EyeOff } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { useAdminPreviewValues } from "@/components/AdminPreview";
import { Banner } from "@/components/AdminUI";
import { adminRpc, dbNotReadyMessage, isMissingFn, type AdminSession } from "@/lib/admin";
import { HOME_SECTIONS, parseHomeSections, type HomeSectionState } from "@/lib/homeSections";
import { ErrorLine, Loading, SavedLine } from "@/components/AdminUI";
import type { Lang } from "@/lib/types";
import { corruptJsonArray, CORRUPT_MSG } from "@/lib/corruptJson";

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [rows, setRows] = useState<HomeSectionState[] | null>(null);

  useAdminPreviewValues(rows ? { home_sections: JSON.stringify(rows) } : null);
  const [missing, setMissing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const rowsRef = useRef<HomeSectionState[] | null>(null);
  rowsRef.current = rows;
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let live = true;
    // القفل بيفضل شغال طول إعادة المحاولة لحد نجاح القراءة.
    adminRpc<Record<string, string>>("web_admin_settings", {}, session.token, ar)
      .then((v) => {
        if (!live) return;
        if (corruptJsonArray(v?.home_sections)) {
          setLoadFailed(true); setMissing(false); setError(ar ? CORRUPT_MSG.ar : CORRUPT_MSG.en);
          setRows(parseHomeSections(undefined)); return;
        }
        setLoadFailed(false); setMissing(false); setError(""); setRows(parseHomeSections(v?.home_sections));
      })
      .catch((e) => {
        if (!live) return;
        setLoadFailed(true);
        // مفيش دالة/جدول في قاعدة البيانات: بنعرض الترتيب الحالي بدل شاشة فاضية.
        // أي سبب تاني بيتعرض زي ما هو.
        setMissing(isMissingFn(e));
        if (!isMissingFn(e)) setError(e?.message || "error");
        setRows(parseHomeSections(undefined));
      });
    return () => { live = false; };
  }, [session.token, ar, retry]);

  async function save() {
    if (!rows || loadFailed) return;
    const snapAtSave = JSON.stringify(rows);
    setBusy(true); setError(""); setSaved(false);
    try {
      await adminRpc("web_admin_settings_save", { p_values: { home_sections: snapAtSave } }, session.token, ar);
      if (JSON.stringify(rowsRef.current) !== snapAtSave) { setSaved(false); setError(ar ? "اتحفظ اللي كان مكتوب وقت ما دوست حفظ، بس فيه تعديلات اتعملت أثناء الحفظ ولسه ما اتحفظتش — دوس حفظ تاني." : "What was on screen when you pressed Save was saved, but edits made during saving are not saved yet — press Save again."); }
      else setSaved(true);
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(false); }
  }

  if (!rows) return <Loading />;

  return (
    <div className="max-w-2xl space-y-4">
      {missing && <Banner>{dbNotReadyMessage(ar)}</Banner>}
      {loadFailed && (
        <Banner>
          {ar ? "مش قادرين نحمّل ترتيب الأقسام المحفوظ، فالحركة والحفظ مقفولين عشان ما يمسحوش الترتيب. " : "Could not load the saved section order, so moving and saving are locked. "}
          <button type="button" className="font-bold underline" onClick={() => setRetry((n) => n + 1)}>{ar ? "حاول تاني" : "Try again"}</button>
        </Banner>
      )}
      <p className="text-sm text-neutral-600">
        {ar
          ? "دي أقسام الصفحة الرئيسية بترتيبها الحالي. طلّع ونزّل بالسهمين، واقفل العين عشان تخفي قسم. أي قسم مخفي مش بيتشال من البيانات، بترجّعه في أي وقت."
          : "These are the home sections in their current order. Reorder with the arrows and toggle the eye to hide one. Nothing is deleted."}
      </p>
      <ul className="divide-y rounded-xl border">
        {rows.map((r, i) => {
          const meta = HOME_SECTIONS.find((s) => s.id === r.id)!;
          return (
            <li key={r.id} className={`flex items-center gap-3 p-3 ${r.visible ? "" : "bg-neutral-50 text-neutral-400"}`}>
              <span className="w-6 text-xs font-bold text-neutral-400">{i + 1}</span>
              <span className="flex-1 text-sm font-bold">{ar ? meta.ar : meta.en}</span>
              <button
                type="button" disabled={loadFailed}
                onClick={() => { setSaved(false); setRows(rows.map((x, j) => (j === i ? { ...x, visible: !x.visible } : x))); }}
                className={`rounded border p-1.5 ${r.visible ? "text-green-700" : "text-neutral-400"}`}
                title={ar ? "إظهار/إخفاء" : "Show/hide"}
              >
                {r.visible ? <Eye size={16} /> : <EyeOff size={16} />}
              </button>
              <button type="button" disabled={loadFailed || i === 0} onClick={() => { setSaved(false); setRows(move(rows, i, i - 1)); }} className="rounded border p-1.5 disabled:opacity-30"><ArrowUp size={14} /></button>
              <button type="button" disabled={loadFailed || i === rows.length - 1} onClick={() => { setSaved(false); setRows(move(rows, i, i + 1)); }} className="rounded border p-1.5 disabled:opacity-30"><ArrowDown size={14} /></button>
            </li>
          );
        })}
      </ul>
      {error && <ErrorLine>{error}</ErrorLine>}
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" onClick={save} disabled={busy || loadFailed}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
        {saved && <SavedLine ar={ar} />}
        <button
          type="button"
          className="btn btn-outline py-2 text-xs" disabled={loadFailed}
          onClick={() => { if (!confirm(ar ? "ترجّع ترتيب الأقسام للافتراضي؟ ترتيبك الحالي في الشاشة هيضيع قبل الحفظ." : "Reset the section order to default? Your current on-screen order will be lost.")) return; setRows(parseHomeSections(undefined)); setSaved(false); }}
        >
          {ar ? "رجّع الترتيب الافتراضي" : "Reset to default order"}
        </button>
      </div>
    </div>
  );
}

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "ترتيب أقسام الرئيسية" : "Home sections"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
