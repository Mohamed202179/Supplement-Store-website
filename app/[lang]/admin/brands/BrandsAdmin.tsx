"use client";
// شريط اللوجوهات في الرئيسية: صور بس، من غير أي أسماء ماركات.
// الشاشة دي فيها تلات حركات بس: تحذف صورة، تغيّر صورة، أو تضيف صورة زيادة.
// مفيش خانات نص ولا أي إعداد تاني. كل حركة بتتحفظ على طول في إعدادات الموقع
// (نفس مفتاح ui_brand_logos) بالترتيب اللي انت شايفه، والشريط في الرئيسية بيقرا
// نفس القايمة. الرفع نفس رفع المنتجات (adminUploadImage) ونفس التخزين.
import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Plus, Trash2, Upload } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { useAdminPreviewValues } from "@/components/AdminPreview";
import { adminRpc, adminUploadImage, type AdminSession } from "@/lib/admin";
import { Card, ErrorLine, Loading, SavedLine } from "@/components/AdminUI";
import VariantImg from "@/components/VariantImg";
import { DEFAULT_BRAND_LOGOS, parseBrandLogos } from "@/lib/brandLogos";
import { brand } from "@/lib/brand";
import { corruptJsonArray, corruptJsonObject, CORRUPT_MSG } from "@/lib/corruptJson";

// مطابقة اسم ملف اللوجو باسم ماركة في الكتالوج: بتقبل بس المطابقة النضيفة
// (نفس الاسم بعد شيل الشرطات والمسافات وحالة الحروف)، ولو الاسم متكرر بصيغتين
// مختلفتين (Evolve / EVOLVE) بنسيبه فاضي للمالك يختار بنفسه.
const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function autoBrand(logoUrl: string, brands: string[]): string {
  const file = logoUrl.split("/").pop()!.replace(/\.[a-z0-9]+$/i, "");
  const n = norm(file);
  if (!n) return "";
  const hits = brands.filter((b) => norm(b) === n);
  return hits.length === 1 ? hits[0] : "";
}
import type { Lang } from "@/lib/types";

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [logos, setLogos] = useState<string[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, setReload] = useState(0);

  // اللوجو ← الماركة اللي بيفتحها. فاضي = اللوجو مش مربوط، وبيبان زي ما هو.
  const [map, setMap] = useState<Record<string, string>>({});
  const [brands, setBrands] = useState<string[]>([]);
  useAdminPreviewValues(logos ? { ui_brand_logos: JSON.stringify(logos), ui_brand_logo_brands: JSON.stringify(map) } : null);
  const [busy, setBusy] = useState<string>("");
  // مرآة أحدث حالة: عملية بتخلص بعد رفع طويل تبني على أحدث قايمة/خريطة،
  // مش لقطة وقت الضغط، فما تمسحش مطابقة تلقائية أو تعديل وصل في النص.
  const stateRef = useRef({ logos, map });
  stateRef.current = { logos, map };
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let live = true;
    setLogos(null); setLoadFailed(false); setError("");
    adminRpc<Record<string, string>>("web_admin_settings", {}, session.token, ar)
      .then((v) => {
        if (!live) return;
        // JSON محفوظ تالف مش «مفيش حاجة»: قفل الحفظ بدل كتابة الافتراضية فوقه.
        if (corruptJsonArray(v?.ui_brand_logos ?? v?.brand_logos) || corruptJsonObject(v?.ui_brand_logo_brands)) {
          setLoadFailed(true); setError(ar ? CORRUPT_MSG.ar : CORRUPT_MSG.en); return;
        }
        // مفيش حاجة محفوظة = بنبدأ بقايمة اللوجوهات الافتراضية، وأي تعديل بيحفظ القايمة كلها.
        const list = v?.ui_brand_logos === undefined && v?.brand_logos === undefined ? DEFAULT_BRAND_LOGOS : parseBrandLogos(v?.ui_brand_logos ?? v?.brand_logos);
        setLogos(list);
        let saved: Record<string, string> = {};
        try {
          const raw = JSON.parse(v?.ui_brand_logo_brands ?? "{}") as unknown;
          if (raw && typeof raw === "object" && !Array.isArray(raw)) {
            for (const [k, val] of Object.entries(raw as Record<string, unknown>)) if (typeof val === "string" && val.trim()) saved[k] = val.trim();
          }
        } catch { saved = {}; }
        setMap(saved);
      })
      // فشل التحميل مش معناه «الافتراضية»: أي حفظ بعدها هيكتب الافتراضية
      // فوق ترتيب وربط المالك المحفوظ. بنقفل الشاشة لحد ما التحميل ينجح.
      .catch((e) => { if (live) { setLoadFailed(true); setError(e?.message || "error"); } });
    return () => { live = false; };
  }, [session.token, ar, reload]);

  // قايمة الماركات اللي في الكتالوج: بنقراها من نفس العرض العام اللي الموقع بيقرا منه.
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;
    let live = true;
    // ترقيم صفحات بترتيب ثابت: ماركة بعد أول 1000 صف ما تختفيش من القائمة.
    (async () => {
      const all: { brand?: string }[] = [];
      for (let from = 0; ; from += 1000) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        let r: Response;
        try {
          r = await fetch(`${url}/rest/v1/storefront_catalog?select=brand&order=brand.asc,variant_id.asc&limit=1000&offset=${from}`, {
            headers: { apikey: key, Authorization: `Bearer ${key}`, "Accept-Profile": brand.data.schema },
            signal: ctrl.signal,
          });
        } finally { clearTimeout(timer); }
        if (!r.ok) throw new Error(`catalog brands ${r.status}`);
        const page = await r.json().catch(() => []);
        if (!Array.isArray(page) || !page.length) break;
        all.push(...page);
        if (page.length < 1000) break;
      }
      return all;
    })()
      .then((rows: { brand?: string }[]) => {
        if (!live || !Array.isArray(rows)) return;
        const uniq = [...new Set(rows.map((r) => (r.brand ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
        setBrands(uniq);
      })
      .catch(() => {
        // فشل قائمة الماركات ما يعديش بصمت: الشريط شغال، بس اختيار ربط
        // لوجو بماركة ناقص ولازم المالك يعرف السبب بدل قائمة فاضية.
        if (live) setError(ar ? "مش قادرين نحمّل قائمة ماركات الكتالوج دلوقتي، فاختيار ربط اللوجوهات ممكن يكون ناقص. حدّث الصفحة وحاول تاني." : "Could not load the catalog brand list, so logo brand choices may be incomplete. Refresh and try again.");
      });
    return () => { live = false; };
  }, [ar]);

  // المطابقة التلقائية: بتتطبق على اللوجوهات اللي لسه ملهاش اختيار، وبتتحفظ مع أول حفظ.
  useEffect(() => {
    if (!logos || !brands.length || busy) return;
    setMap((cur) => {
      const next = { ...cur };
      let changed = false;
      for (const url of logos) {
        if (url in next) continue; // قيمة فارغة = فك ربط صريح، المطابقة ما تحييهوش
        const hit = autoBrand(url, brands);
        if (hit) { next[url] = hit; changed = true; }
      }
      return changed ? next : cur;
    });
  }, [logos, brands, busy]);

  async function save(next: string[], nextMap: Record<string, string> = map) {
    // خريطة الربط بتتنقى على اللوجوهات المحفوظة فعلًا: مدخل يتيم من حذف
    // قديم ما يحياش لو نفس الرابط رجع.
    const pruned = Object.fromEntries(Object.entries(nextMap).filter(([u]) => next.includes(u)));
    await adminRpc("web_admin_settings_save", { p_values: { ui_brand_logos: JSON.stringify(next), ui_brand_logo_brands: JSON.stringify(pruned) } }, session.token, ar);
    setLogos(next); setMap(pruned);
    setSaved(true);
  }

  // اختيار ماركة للوجو (أو فصله): بيتحفظ على طول، وبيغلب أي مطابقة تلقائية.
  async function pickBrand(url: string, value: string) {
    if (!logos || busy) return;
    const nextMap = { ...map };
    nextMap[url] = value; // الفارغ علامة فك ربط صريح بتتحفظ، مش حذف يرجّع المطابقة
    setBusy(`b${url}`); setError(""); setSaved(false);
    try { await save(logos, nextMap); }
    catch (e: any) { setError(e?.message || "error"); }
    finally { setBusy(""); }
  }

  // تغيير صورة: نفس المكان في الترتيب، صورة جديدة.
  async function replace(i: number, file: File | undefined) {
    if (!file || !logos || busy) return;
    setBusy(`r${i}`); setError(""); setSaved(false);
    try {
      const url = await adminUploadImage(file, "brands", session.token);
      const cur = stateRef.current.logos ?? logos;
      const next = cur.map((u, k) => (k === i ? url : u));
      // ربط الماركة بيتنقل للرابط الجديد، وإلا اللوجو المستبدل يفقد لينكه بصمت.
      const nextMap = { ...stateRef.current.map };
      const old = cur[i];
      if (old && old in nextMap) { nextMap[url] = nextMap[old]; if (!next.includes(old)) delete nextMap[old]; }
      await save(next, nextMap);
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(""); }
  }

  // إضافة صورة زيادة: آخر الشريط.
  async function add(file: File | undefined) {
    if (!file || !logos || busy) return;
    setBusy("add"); setError(""); setSaved(false);
    try {
      const url = await adminUploadImage(file, "brands", session.token);
      await save([...(stateRef.current.logos ?? logos), url], stateRef.current.map);
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(""); }
  }

  async function remove(i: number) {
    if (!logos || busy) return;
    setBusy(`d${i}`); setError(""); setSaved(false);
    try {
      await save(logos.filter((_, k) => k !== i));
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(""); }
  }

  if (loadFailed) return (
    <Card title={ar ? "مش قادرين نحمّل اللوجوهات" : "Could not load the logos"}>
      <p className="text-sm text-neutral-600">{ar ? "الحفظ مقفول دلوقتي عشان ما نكتبش اللوجوهات الافتراضية فوق ترتيبك المحفوظ. جرّب التحميل تاني." : "Saving is locked so the defaults do not overwrite your saved order. Try loading again."}</p>
      {error && <ErrorLine>{error}</ErrorLine>}
      <button type="button" className="btn btn-primary mt-3" onClick={() => setReload((n) => n + 1)}>{ar ? "حاول تاني" : "Try again"}</button>
    </Card>
  );
  if (logos === null) return <Loading />;

  return (
    <div className="space-y-4">
      <Card title={ar ? "شريط اللوجوهات" : "Logo strip"} hint={ar ? "صور بس." : "Images only."}>
        <p className="mb-3 text-xs text-neutral-500">
          {ar
            ? "الصور اللي بتظهر في الشريط المتحرك في الرئيسية. تضيف صورة، تغيّر صورة، أو تحذف صورة — وكل حركة بتتحفظ على طول. وتحت كل لوجو تختار الماركة اللي اللوجو يفتحها لما حد يضغط عليه."
            : "The images in the home page moving strip. Add one, replace one, or delete one — each action saves straight away."}
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {logos.map((url, i) => {
            const working = busy !== "";
            return (
              <div key={`${url}-${i}`} className="rounded-lg border border-neutral-200 p-2">
                <span className="grid h-16 place-items-center overflow-hidden rounded-md bg-neutral-50 px-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <VariantImg src={url} alt="" sizes="160px" className="max-h-full max-w-full object-contain" />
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
                <select
                  className="input mt-2 w-full py-1 text-xs"
                  value={map[url] ?? ""}
                  disabled={busy !== ""}
                  onChange={(e) => void pickBrand(url, e.target.value)}
                  title={ar ? "الضغط على اللوجو يفتح منتجات الماركة دي" : "Tapping the logo opens this brand"}
                >
                  <option value="">{ar ? "مش مربوط بماركة" : "Not linked"}</option>
                  {brands.map((b) => <option key={b} value={b}>{b}</option>)}
                  {map[url] && !brands.includes(map[url]) && <option value={map[url]}>{map[url]}</option>}
                </select>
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
            <input type="file" accept="image/*" className="hidden" disabled={busy !== ""}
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
