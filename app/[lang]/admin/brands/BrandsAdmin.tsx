"use client";
// شريط اللوجوهات في الرئيسية: صور بس، من غير أي أسماء ماركات.
// الشاشة دي فيها تلات حركات بس: تحذف صورة، تغيّر صورة، أو تضيف صورة زيادة.
// مفيش خانات نص ولا أي إعداد تاني. كل حركة بتتحفظ على طول في إعدادات الموقع
// (نفس مفتاح ui_brand_logos) بالترتيب اللي انت شايفه، والشريط في الرئيسية بيقرا
// نفس القايمة. الرفع نفس رفع المنتجات (adminUploadImage) ونفس التخزين.
import { useEffect, useState } from "react";
import { Image as ImageIcon, Plus, Trash2, Upload } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { useAdminPreviewValues } from "@/components/AdminPreview";
import { adminRpc, adminUploadImage, type AdminSession } from "@/lib/admin";
import { Card, ErrorLine, Loading, SavedLine } from "@/components/AdminUI";
import { DEFAULT_BRAND_LOGOS, parseBrandLogos } from "@/lib/brandLogos";
import type { Lang } from "@/lib/types";

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [logos, setLogos] = useState<string[] | null>(null);

  useAdminPreviewValues(logos ? { ui_brand_logos: JSON.stringify(logos) } : null);
  const [busy, setBusy] = useState<string>("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let live = true;
    adminRpc<Record<string, string>>("web_admin_settings", {}, session.token, ar)
      .then((v) => {
        if (!live) return;
        // مفيش حاجة محفوظة = بنبدأ بقايمة اللوجوهات الافتراضية، وأي تعديل بيحفظ القايمة كلها.
        setLogos(v?.ui_brand_logos === undefined && v?.brand_logos === undefined ? DEFAULT_BRAND_LOGOS : parseBrandLogos(v?.ui_brand_logos ?? v?.brand_logos));
      })
      .catch((e) => { if (live) { setLogos(DEFAULT_BRAND_LOGOS); setError(e?.message || "error"); } });
    return () => { live = false; };
  }, [session.token, ar]);

  async function save(next: string[]) {
    await adminRpc("web_admin_settings_save", { p_values: { ui_brand_logos: JSON.stringify(next) } }, session.token, ar);
    setLogos(next);
    setSaved(true);
  }

  // تغيير صورة: نفس المكان في الترتيب، صورة جديدة.
  async function replace(i: number, file: File | undefined) {
    if (!file || !logos) return;
    setBusy(`r${i}`); setError(""); setSaved(false);
    try {
      const url = await adminUploadImage(file, "brands", session.token);
      const next = logos.map((u, k) => (k === i ? url : u));
      await save(next);
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(""); }
  }

  // إضافة صورة زيادة: آخر الشريط.
  async function add(file: File | undefined) {
    if (!file || !logos) return;
    setBusy("add"); setError(""); setSaved(false);
    try {
      const url = await adminUploadImage(file, "brands", session.token);
      await save([...logos, url]);
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(""); }
  }

  async function remove(i: number) {
    if (!logos) return;
    setBusy(`d${i}`); setError(""); setSaved(false);
    try {
      await save(logos.filter((_, k) => k !== i));
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(""); }
  }

  if (logos === null) return <Loading />;

  return (
    <div className="space-y-4">
      <Card title={ar ? "شريط اللوجوهات" : "Logo strip"} hint={ar ? "صور بس." : "Images only."}>
        <p className="mb-3 text-xs text-neutral-500">
          {ar
            ? "الصور اللي بتظهر في الشريط المتحرك في الرئيسية. تضيف صورة، تغيّر صورة، أو تحذف صورة — وكل حركة بتتحفظ على طول."
            : "The images in the home page moving strip. Add one, replace one, or delete one — each action saves straight away."}
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {logos.map((url, i) => {
            const working = busy === `r${i}` || busy === `d${i}`;
            return (
              <div key={`${url}-${i}`} className="rounded-lg border border-neutral-200 p-2">
                <span className="grid h-16 place-items-center overflow-hidden rounded-md bg-neutral-50 px-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="max-h-full max-w-full object-contain" />
                </span>
                <div className="mt-2 flex gap-1">
                  <label className={`btn btn-outline flex-1 cursor-pointer py-1 text-xs ${working ? "opacity-50" : ""}`}>
                    <Upload size={12} /> {busy === `r${i}` ? "…" : (ar ? "تغيير" : "Replace")}
                    <input type="file" accept="image/*" className="hidden" disabled={working}
                      onChange={(e) => { void replace(i, e.target.files?.[0]); e.currentTarget.value = ""; }} />
                  </label>
                  <button type="button" className="btn btn-outline py-1 text-xs" disabled={working} onClick={() => void remove(i)}>
                    <Trash2 size={12} /> {busy === `d${i}` ? "…" : (ar ? "حذف" : "Delete")}
                  </button>
                </div>
              </div>
            );
          })}
          <label className={`grid min-h-[124px] cursor-pointer place-items-center gap-1 rounded-lg border border-dashed border-neutral-300 p-2 text-center text-xs font-bold text-neutral-500 ${busy === "add" ? "opacity-50" : ""}`}>
            {busy === "add" ? <span>…</span> : (
              <>
                <Plus size={18} />
                <span>{ar ? "إضافة صورة" : "Add image"}</span>
                {!logos.length && <ImageIcon size={14} className="text-neutral-300" />}
              </>
            )}
            <input type="file" accept="image/*" className="hidden" disabled={busy === "add"}
              onChange={(e) => { void add(e.target.files?.[0]); e.currentTarget.value = ""; }} />
          </label>
        </div>
      </Card>
      {error && <ErrorLine>{error}</ErrorLine>}
      {saved && <SavedLine ar={ar} />}
    </div>
  );
}

export default function BrandsAdmin({ lang }: { lang: Lang }) {
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "شريط اللوجوهات" : "Logo strip"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
