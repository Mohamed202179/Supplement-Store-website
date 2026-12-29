"use client";
// الفروع: ليستة المالك بيضيف ويمسح ويرتّب فيها. كل فرع: الاسم، المدينة، العنوان،
// التليفون، المواعيد، ولينك خريطة (لو سايبه فاضي بنعمل بحث جوجل مابس من العنوان).
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Plus } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, isMissingFn, type AdminSession } from "@/lib/admin";
import { DEFAULT_BRANCHES, type SiteBranch } from "@/lib/branches";
import { Banner, Card, ErrorLine, Field, Loading, RowTools, SavedLine } from "@/components/AdminUI";
import type { Lang } from "@/lib/types";
import { branchesDifferingFromStore } from "@/lib/hours";

const blank = (): SiteBranch => ({
  id: `new-${Math.random().toString(36).slice(2)}`,
  name_ar: "", name_en: "", city_ar: "", city_en: "", address_ar: "", address_en: "",
  phone: "", hours_ar: "", hours_en: "", map_url: "", sort: 0, visible: true,
});

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [rows, setRows] = useState<SiteBranch[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  // مواعيد المتجر المكتوبة: سطر الفوتر وصفحة التواصل بياخدها، فبنقارنها بمواعيد الفروع.
  const [storeHours, setStoreHours] = useState<{ ar: string; en: string }>({ ar: "", en: "" });
  const rowsRef = useRef<SiteBranch[] | null>(null);
  rowsRef.current = rows;

  useEffect(() => {
    let live = true;
    setRows(null); setLoadFailed(false); setError("");
    adminRpc<SiteBranch[]>("web_admin_branches", {}, session.token, ar)
      .then((v) => { if (live) setRows(Array.isArray(v) ? v : []); })
      .catch((e) => {
        if (!live) return;
        setMissing(isMissingFn(e));
        // فشل تحميل عادي: الافتراضي للعرض بس والحفظ مقفول، عشان حفظ واحد
        // ما يستبدلش فروع المالك المحفوظة بالافتراضية.
        if (!isMissingFn(e)) { setLoadFailed(true); setError(e?.message || "error"); }
        setRows(DEFAULT_BRANCHES);
      });
    adminRpc<Record<string, string>>("web_admin_settings", {}, session.token, ar)
      .then((v) => { if (live) setStoreHours({ ar: v?.hours_ar ?? "", en: v?.hours_en ?? "" }); })
      .catch(() => {});
    return () => { live = false; };
  }, [session.token, ar, reload]);

  const patch = (i: number, p: Partial<SiteBranch>) =>
    setRows((rs) => (rs ?? []).map((r, j) => (j === i ? { ...r, ...p } : r)));

  async function save() {
    if (!rows || loadFailed) return;
    const snapAtSave = JSON.stringify(rows);
    setBusy(true); setError(""); setSaved(false);
    try {
      await adminRpc("web_admin_branches_save", { p_branches: rows }, session.token, ar);
      if (JSON.stringify(rowsRef.current) !== snapAtSave) { setSaved(false); setError(ar ? "اتحفظ اللي كان مكتوب وقت ما دوست حفظ، بس فيه تعديلات اتعملت أثناء الحفظ ولسه ما اتحفظتش — دوس حفظ تاني." : "What was on screen when you pressed Save was saved, but edits made during saving are not saved yet — press Save again."); }
      else setSaved(true);
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(false); }
  }

  if (!rows) return <Loading />;

  const hoursDiffs = branchesDifferingFromStore(storeHours, rows);

  return (
    <div className="max-w-4xl space-y-4">
      {loadFailed && (
        <Banner>
          {ar ? "مش قادرين نحمّل الفروع المحفوظة، فاللي شايفه افتراضي والحفظ مقفول عشان ما نمسحش المحفوظ. " : "Could not load the saved branches, so these are defaults and saving is locked. "}
          <button type="button" className="font-bold underline" onClick={() => setReload((n) => n + 1)}>{ar ? "حاول تاني" : "Try again"}</button>
        </Banner>
      )}
      {missing && (
        <Banner>
          {ar
            ? "دي الفروع الحالية. عشان الحفظ يشتغل، شغّل ملف sql/13_web_site_editable.sql مرة واحدة في Supabase."
            : "These are the current branches. To save, run sql/13_web_site_editable.sql once in Supabase."}
        </Banner>
      )}
      {hoursDiffs.length > 0 && (
        <p className="text-[11px] font-bold text-amber-700">
          {ar
            ? `مواعيد الفروع دي مختلفة عن مواعيد المتجر «${storeHours.ar || storeHours.en}» اللي بتظهر في الفوتر وصفحة التواصل: ${hoursDiffs.map((d) => `«${d.ar || d.en}» ${d.hours.ar || d.hours.en}`).join("، ")}.`
            : `These hours differ from the store hours “${storeHours.en || storeHours.ar}” shown in the footer and contact page: ${hoursDiffs.map((d) => `“${d.en || d.ar}” ${d.hours.en || d.hours.ar}`).join(", ")}.`}
        </p>
      )}
      <p className="text-sm text-neutral-600">
        {ar ? "الفروع دي هي اللي بتظهر في صفحة «فروعنا». الترتيب بالسهمين." : "These are the branches on the stores page. Order with the arrows."}
      </p>
      <Card title={ar ? "الفروع" : "Branches"}>
        {rows.length === 0 && <p className="text-sm text-neutral-500">{ar ? "مفيش فروع." : "No branches."}</p>}
        {rows.map((r, i) => (
          <div key={r.id} className="rounded-xl border bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-neutral-400">#{i + 1}</span>
              <label className="flex items-center gap-2 text-xs font-bold text-neutral-600">
                <input type="checkbox" checked={r.visible} onChange={(e) => patch(i, { visible: e.target.checked })} />
                {ar ? "ظاهر في الموقع" : "Visible"}
              </label>
              <RowTools
                ar={ar} index={i} count={rows.length}
                onUp={() => setRows(move(rows, i, i - 1))}
                onDown={() => setRows(move(rows, i, i + 1))}
                onDelete={() => setRows(rows.filter((_, j) => j !== i))}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={ar ? "الاسم — عربي" : "Name — Arabic"} value={r.name_ar} onChange={(v) => patch(i, { name_ar: v })} />
              <Field label={ar ? "الاسم — إنجليزي" : "Name — English"} dir="ltr" value={r.name_en} onChange={(v) => patch(i, { name_en: v })} />
              <Field label={ar ? "المدينة — عربي" : "City — Arabic"} value={r.city_ar} onChange={(v) => patch(i, { city_ar: v })} />
              <Field label={ar ? "المدينة — إنجليزي" : "City — English"} dir="ltr" value={r.city_en} onChange={(v) => patch(i, { city_en: v })} />
              <Field label={ar ? "العنوان — عربي" : "Address — Arabic"} value={r.address_ar} onChange={(v) => patch(i, { address_ar: v })} />
              <Field label={ar ? "العنوان — إنجليزي" : "Address — English"} dir="ltr" value={r.address_en} onChange={(v) => patch(i, { address_en: v })} />
              <Field label={ar ? "التليفون" : "Phone"} dir="ltr" value={r.phone} onChange={(v) => patch(i, { phone: v })} />
              <Field
                label={ar ? "لينك الخريطة" : "Map link"} dir="ltr" value={r.map_url} onChange={(v) => patch(i, { map_url: v })}
                placeholder="https://maps.google.com/?q=..."
                hint={ar ? "سيبه فاضي، والموقع يعمل بحث جوجل مابس من العنوان." : "Leave empty and the site builds a Google Maps search from the address."}
              />
              <Field label={ar ? "المواعيد — عربي" : "Hours — Arabic"} value={r.hours_ar} onChange={(v) => patch(i, { hours_ar: v })} />
              <Field label={ar ? "المواعيد — إنجليزي" : "Hours — English"} dir="ltr" value={r.hours_en} onChange={(v) => patch(i, { hours_en: v })} />
            </div>
          </div>
        ))}
        <button type="button" className="btn btn-outline py-2 text-xs" onClick={() => setRows([...rows, blank()])}>
          <Plus size={14} /> {ar ? "زوّد فرع" : "Add branch"}
        </button>
      </Card>
      {error && <ErrorLine>{error}</ErrorLine>}
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" onClick={save} disabled={busy || missing || loadFailed}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
        {saved && <SavedLine ar={ar} />}
      </div>
    </div>
  );
}

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "الفروع" : "Branches"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
