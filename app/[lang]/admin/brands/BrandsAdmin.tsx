"use client";
// صور الماركات: كل ماركة ليها صورة واحدة يرفعها المالك من هنا، وبتظهر في شريط
// «تسوق حسب الماركة» بدل الاسم المكتوب. الماركة اللي مرفوعلهاش صورة بتفضل باسمها.
// الرفع نفس رفع المنتجات والباكدجات (adminUploadImage) والتخزين نفسه، والحفظ في
// إعدادات الموقع زي باقي الشاشات — مفيش جدول جديد ولا خطوة SQL.
import { useEffect, useState } from "react";
import { Image as ImageIcon, Trash2, Upload } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, adminUploadImage, type AdminSession } from "@/lib/admin";
import { Card, ErrorLine, Loading, SavedLine } from "@/components/AdminUI";
import type { Lang } from "@/lib/types";

type Logos = Record<string, string>;

function parse(raw: string | undefined): Logos {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object") return {};
    const out: Logos = {};
    for (const [k, val] of Object.entries(v)) if (typeof val === "string" && val) out[k] = val;
    return out;
  } catch {
    return {};
  }
}

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [brands, setBrands] = useState<string[] | null>(null);
  const [logos, setLogos] = useState<Logos | null>(null);
  const [busy, setBusy] = useState<string>("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let live = true;
    // نفس مصدر الماركات في الموقع: أسماء المنتجات نفسها، مرتبة أبجديًا زي الشريط.
    adminRpc<{ brand?: string }[]>("web_admin_products", { p_search: null, p_limit: 500 }, session.token, ar)
      .then((rows) => {
        if (!live) return;
        const names = Array.from(new Set((Array.isArray(rows) ? rows : []).map((r) => (r?.brand ?? "").trim()).filter(Boolean))).sort();
        setBrands(names);
      })
      .catch(() => { if (live) setBrands([]); });
    adminRpc<Record<string, string>>("web_admin_settings", {}, session.token, ar)
      .then((v) => { if (live) setLogos(parse(v?.ui_brand_logos ?? v?.brand_logos)); })
      .catch((e) => { if (live) { setLogos({}); setError(e?.message || "error"); } });
    return () => { live = false; };
  }, [session.token, ar]);

  async function save(next: Logos) {
    await adminRpc("web_admin_settings_save", { p_values: { ui_brand_logos: JSON.stringify(next) } }, session.token, ar);
    setLogos(next);
    setSaved(true);
  }

  async function pick(brand: string, file: File | undefined) {
    if (!file) return;
    setBusy(brand); setError(""); setSaved(false);
    try {
      const url = await adminUploadImage(file, "brands", session.token);
      await save({ ...(logos ?? {}), [brand]: url });
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(""); }
  }

  async function remove(brand: string) {
    setBusy(brand); setError(""); setSaved(false);
    try {
      const next = { ...(logos ?? {}) };
      delete next[brand];
      await save(next);
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(""); }
  }

  if (logos === null || brands === null) return <Loading />;

  return (
    <div className="space-y-4">
      <Card title={ar ? "صور الماركات" : "Brand images"} hint={ar ? "صورة واحدة لكل ماركة." : "One image per brand."}>
        <p className="mb-3 text-xs text-neutral-500">
          {ar
            ? "ارفع صورة لكل ماركة، وهي اللي تظهر في شريط الماركات في الرئيسية بدل الاسم. الماركة اللي من غير صورة بتفضل باسمها. الصورة بتتحفظ أول ما ترفعها."
            : "Upload one image per brand and it replaces the name in the home brands strip. A brand with no image keeps its name. Each upload saves straight away."}
        </p>
        <div className="grid gap-2">
          {brands.map((b) => {
            const url = logos[b] ?? "";
            const working = busy === b;
            return (
              <div key={b} className="flex items-center gap-3 rounded-lg border border-neutral-200 p-2">
                <span className="grid h-12 w-16 shrink-0 place-items-center overflow-hidden rounded-md bg-neutral-50">
                  {url
                    /* eslint-disable-next-line @next/next/no-img-element */
                    ? <img src={url} alt={b} className="h-full w-full object-contain" />
                    : <ImageIcon size={16} className="text-neutral-400" />}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-bold">{b}</span>
                <label className={`btn btn-outline cursor-pointer py-2 text-xs ${working ? "opacity-50" : ""}`}>
                  <Upload size={14} /> {working ? "…" : (ar ? (url ? "تغيير" : "رفع صورة") : (url ? "Replace" : "Upload"))}
                  <input
                    type="file" accept="image/*" className="hidden" disabled={working}
                    onChange={(e) => { void pick(b, e.target.files?.[0]); e.currentTarget.value = ""; }}
                  />
                </label>
                {url && (
                  <button type="button" className="btn btn-outline py-2 text-xs" disabled={working} onClick={() => void remove(b)}>
                    <Trash2 size={14} /> {ar ? "حذف" : "Remove"}
                  </button>
                )}
              </div>
            );
          })}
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
    <AdminShell lang={lang} title={ar ? "صور الماركات" : "Brand images"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
