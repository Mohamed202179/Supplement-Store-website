"use client";
// الباكدجات: كذا منتج بيتباعوا مع بعض بسعر واحد.
// الموقع بيعرض التوفير، والأوردر بيوصل الـPOS بوسم الباندل على بنود الفاتورة
// (sql/24_web_bundles_pos.sql)، والمخزون بينزل من كل منتج جوه الباندل.
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, Check, ChevronLeft, ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, adminUploadImage, isMissingFn, type AdminSession } from "@/lib/admin";
import { Banner, ErrorLine } from "@/components/AdminUI";
import { ImageList, MAX_IMAGES, type Img } from "@/components/AdminImageList";
import type { Lang } from "@/lib/types";

type Part = { product_id: string; name: string; qty: number; price: number };
type Bundle = {
  id: string; name_ar: string; name_en: string;
  description_ar: string; description_en: string;
  goal_ar: string; goal_en: string;
  image_url: string; price: number; is_active: boolean; parts_value: number; items: Part[];
};
type Product = { kind: string; id: string; name: string; variants: { id: string; label: string; price: number }[] };

const blank = (): Bundle => ({
  id: "", name_ar: "", name_en: "", description_ar: "", description_en: "", goal_ar: "", goal_en: "",
  image_url: "", price: 0, is_active: true, parts_value: 0, items: [],
});

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [rows, setRows] = useState<Bundle[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [imgs, setImgs] = useState<Record<string, Img[]> | null>(null);
  const [open, setOpen] = useState<Bundle | null>(null);
  const [pick, setPick] = useState({ product_id: "", qty: "1" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [needsSql, setNeedsSql] = useState(false);

  const flat = useMemo(
    () => products.flatMap((p) => p.variants.map((v) => ({ id: v.id, price: Number(v.price), label: p.name + (v.label ? ` — ${v.label}` : "") }))),
    [products],
  );

  async function load() {
    setErr("");
    try {
      const [b, p] = await Promise.all([
        adminRpc<Bundle[]>("web_admin_bundles", {}, session.token, ar),
        adminRpc<Product[]>("web_admin_products", { p_search: null, p_limit: 500 }, session.token, ar),
      ]);
      setRows(Array.isArray(b) ? b : []);
      setProducts(Array.isArray(p) ? p : []);
    } catch (e: any) { setErr(e?.message || "error"); setRows([]); }
    // صور الباكدجات: لو الملف لسه مش متشغّل في القاعدة، بنكمّل من غير صور.
    try {
      const list = await adminRpc<{ bundle_id: string; image_url: string; position: number | string; is_main: boolean }[]>(
        "web_admin_bundle_images", {}, session.token, ar);
      const m: Record<string, Img[]> = {};
      for (const r of Array.isArray(list) ? list : []) {
        (m[r.bundle_id] ||= []).push({ image_url: r.image_url, position: Number(r.position) || 0, is_main: !!r.is_main });
      }
      for (const k of Object.keys(m)) m[k].sort((a, b) => a.position - b.position);
      setImgs(m);
    } catch {
      setImgs(null);
    }
  }
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [session.token]);

  function addPart() {
    if (!open || !pick.product_id) return;
    const v = flat.find((x) => x.id === pick.product_id);
    if (!v) return;
    const qty = Math.max(1, Number(pick.qty) || 1);
    setOk(false);
    setOpen({ ...open, items: [...open.items.filter((i) => i.product_id !== v.id), { product_id: v.id, name: v.label, qty, price: v.price }] });
    setPick({ product_id: "", qty: "1" });
  }

  async function save() {
    if (!open) return;
    setBusy(true); setErr(""); setOk(false);
    try {
      const args = {
        p_id: open.id || null,
        p_name_ar: open.name_ar, p_name_en: open.name_en,
        p_image_url: open.image_url, p_price: Number(open.price), p_is_active: open.is_active,
        p_items: open.items.map((i) => ({ product_id: i.product_id, qty: Number(i.qty) })),
      };
      let r: { id?: string } | null = null;
      const withDesc = { ...args, p_description_ar: open.description_ar, p_description_en: open.description_en };
      try {
        r = await adminRpc<{ id?: string }>("web_admin_bundle_save", {
          ...withDesc, p_goal_ar: open.goal_ar, p_goal_en: open.goal_en,
        }, session.token, ar);
      } catch (e: any) {
        // القاعدة لسه على نسخة الدالة الأقدم (من غير الهدف، أو من غير الوصف كمان):
        // بنحفظ باللي موجود وبنقول له إن الملف محتاج يتشغّل، بدل ما الحفظ يفشل.
        if (!isMissingFn(e)) throw e;
        try {
          r = await adminRpc<{ id?: string }>("web_admin_bundle_save", withDesc, session.token, ar);
        } catch (e2: any) {
          if (!isMissingFn(e2)) throw e2;
          r = await adminRpc<{ id?: string }>("web_admin_bundle_save", args, session.token, ar);
        }
        setNeedsSql(true);
      }
      setOk(true);
      // الباندل الجديد بيرجع id، فبنفضل في نفس الشاشة عشان يرفع صوره على طول.
      if (r?.id) setOpen({ ...open, id: String(r.id) });
      await load();
    } catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  async function saveImages(bundleId: string, next: Img[]) {
    const r = await adminRpc<{ images?: { image_url: string; position: number | string; is_main: boolean }[] }>(
      "web_admin_bundle_images_save",
      { p_bundle_id: bundleId, p_images: next.map((x, i) => ({ image_url: x.image_url, position: i + 1, is_main: x.is_main })) },
      session.token, ar);
    const saved: Img[] = (Array.isArray(r?.images) ? r.images : [])
      .map((x) => ({ image_url: x.image_url, position: Number(x.position) || 0, is_main: !!x.is_main }))
      .sort((a, b) => a.position - b.position);
    setImgs((prev) => ({ ...(prev ?? {}), [bundleId]: saved }));
  }

  async function remove(id: string) {
    if (!confirm(ar ? "تحذف الباكدج؟ الفواتير القديمة مش هتتأثر." : "Delete this bundle? Past sales are not affected.")) return;
    setBusy(true); setErr("");
    try { await adminRpc("web_admin_bundle_delete", { p_id: id }, session.token, ar); await load(); }
    catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  const partsValue = (b: Bundle) => b.items.reduce((s, i) => s + Number(i.price) * Number(i.qty), 0);
  const mainImage = (b: Bundle) => {
    const list = imgs?.[b.id] ?? [];
    return (list.find((x) => x.is_main) ?? list[0])?.image_url || b.image_url;
  };

  if (open) {
    const pv = partsValue(open);
    const saving = pv - Number(open.price);
    return (
      <div className="max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button className="flex items-center gap-1 text-sm text-neutral-600" onClick={() => { setOpen(null); setErr(""); setOk(false); }}>
            <ChevronLeft size={16} className={ar ? "rotate-180" : ""} />{ar ? "رجوع للقايمة" : "Back to the list"}
          </button>
          {open.id && (
            <Link href={`/${lang}/bundles/${open.id}`} target="_blank" className="flex items-center gap-1 text-xs font-bold text-brand-700">
              <ExternalLink size={14} />{ar ? "شوفه على الموقع" : "See it on the site"}
            </Link>
          )}
        </div>

        <div className="space-y-4 rounded-xl border p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="text-xs font-bold">{ar ? "الاسم بالعربي" : "Name (Arabic)"}</span>
              <input className="input mt-1 w-full" value={open.name_ar} onChange={(e) => setOpen({ ...open, name_ar: e.target.value })} /></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "الاسم بالإنجليزي" : "Name (English)"}</span>
              <input className="input mt-1 w-full" dir="ltr" value={open.name_en} onChange={(e) => setOpen({ ...open, name_en: e.target.value })} /></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "سعر الباكدج" : "Bundle price"}</span>
              <input className="input mt-1 w-full" dir="ltr" inputMode="decimal" value={String(open.price)}
                onChange={(e) => setOpen({ ...open, price: Number(e.target.value.replace(/[^0-9.]/g, "")) || 0 })} /></label>
            <label className="flex items-center justify-between gap-2 rounded-lg border p-3">
              <span className="text-xs font-bold">{ar ? "منشور على الموقع" : "Published on the site"}</span>
              <input type="checkbox" className="h-5 w-5" checked={open.is_active}
                onChange={(e) => setOpen({ ...open, is_active: e.target.checked })} />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="text-xs font-bold">{ar ? "الهدف بالعربي (فوق اسم الباكدج)" : "Goal (Arabic, above the bundle name)"}</span>
              <input className="input mt-1 w-full" placeholder={ar ? "مثال: بناء عضلي" : "e.g. بناء عضلي"} value={open.goal_ar}
                onChange={(e) => setOpen({ ...open, goal_ar: e.target.value })} /></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "الهدف بالإنجليزي" : "Goal (English)"}</span>
              <input className="input mt-1 w-full" dir="ltr" placeholder="e.g. Muscle building" value={open.goal_en}
                onChange={(e) => setOpen({ ...open, goal_en: e.target.value })} /></label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="text-xs font-bold">{ar ? "الوصف بالعربي" : "Description (Arabic)"}</span>
              <textarea className="input mt-1 w-full" rows={3} value={open.description_ar}
                onChange={(e) => setOpen({ ...open, description_ar: e.target.value })} /></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "الوصف بالإنجليزي" : "Description (English)"}</span>
              <textarea className="input mt-1 w-full" rows={3} dir="ltr" value={open.description_en}
                onChange={(e) => setOpen({ ...open, description_en: e.target.value })} /></label>
          </div>

          <div className="rounded-lg bg-neutral-50 p-3 text-sm">
            {ar ? "قيمة المنتجات" : "Parts value"}: <b>{pv.toFixed(0)}</b>
            {" · "}{ar ? "توفير العميل" : "Customer saves"}: <b className={saving > 0 ? "text-green-700" : "text-red-700"}>{saving.toFixed(0)}</b>
            {saving <= 0 && <span className="ms-2 text-xs text-red-700">{ar ? "(السعر مش أقل من مجموع المنتجات)" : "(price is not below the parts total)"}</span>}
          </div>

          {/* الصور: نفس القايمة اللي في شاشة المنتجات، ونفس الرفع */}
          <div className="rounded-lg border p-3">
            <p className="mb-1 text-xs font-black text-brand-700">{ar ? "صور الباكدج" : "Bundle photos"}</p>
            <p className="mb-2 text-[11px] text-neutral-500">
              {ar
                ? "ارفع الصور من جهازك أو باللينك، رتّبها بالأسهم، وحدّد اللي تظهر على الكروت وفي أول صفحة الباكدج. التغيير بيظهر على الموقع على طول."
                : "Upload from your device or by link, reorder with the arrows, and pick the one the cards and the bundle page lead with. Changes show on the site right away."}
            </p>
            {!open.id ? (
              <p className="rounded-lg bg-neutral-50 p-3 text-[11px] text-neutral-500">
                {ar ? "احفظ الباكدج الأول، وبعدها ترفع صوره هنا." : "Save the bundle first, then upload its photos here."}
              </p>
            ) : imgs === null ? (
              <Banner>{ar ? "الصور محتاجة ملف sql/24_web_bundles_pos.sql يتشغّل مرة واحدة في Supabase." : "Bundle photos need sql/24_web_bundles_pos.sql run once in Supabase."}</Banner>
            ) : (
              <ImageList
                ar={ar}
                list={imgs[open.id] ?? []}
                empty={ar ? "مفيش صور للباكدج ده. لينك الصورة فوق لسه شغال." : "No photos for this bundle yet. The image URL above still works."}
                sqlFile="sql/24_web_bundles_pos.sql"
                onChange={(next) => saveImages(open.id, next)}
                upload={(f) => adminUploadImage(f, "bundles", session.token)}
              />
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-black text-brand-700">{ar ? "المنتجات" : "Products"}</p>
            {open.items.length === 0 && <p className="text-xs text-neutral-500">{ar ? "ضيف منتج واحد على الأقل." : "Add at least one product."}</p>}
            {open.items.map((i) => (
              <div key={i.product_id} className="flex items-center gap-3 rounded-lg border p-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{i.name}</span>
                <input className="input !w-16 shrink-0" dir="ltr" inputMode="numeric" value={String(i.qty)}
                  onChange={(e) => setOpen({ ...open, items: open.items.map((x) => (x.product_id === i.product_id ? { ...x, qty: Math.max(1, Number(e.target.value.replace(/[^0-9]/g, "")) || 1) } : x)) })} />
                <span className="text-xs text-neutral-500">{Number(i.price).toFixed(0)} × {i.qty}</span>
                <button className="text-neutral-500 hover:text-red-700" onClick={() => setOpen({ ...open, items: open.items.filter((x) => x.product_id !== i.product_id) })}><Trash2 size={15} /></button>
              </div>
            ))}
            <div className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed p-2">
              <select className="input flex-1" value={pick.product_id} onChange={(e) => setPick({ ...pick, product_id: e.target.value })}>
                <option value="">{ar ? "ضيف منتج…" : "Add a product…"}</option>
                {flat.map((v) => <option key={v.id} value={v.id}>{v.label} — {v.price}</option>)}
              </select>
              <input className="input !w-20 shrink-0" dir="ltr" inputMode="numeric" value={pick.qty} onChange={(e) => setPick({ ...pick, qty: e.target.value.replace(/[^0-9]/g, "") })} />
              <button className="btn border" onClick={addPart}><Plus size={16} />{ar ? "ضيف" : "Add"}</button>
            </div>
          </div>

          {err && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{err}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
            {ok && <span className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتحفظ" : "Saved"}</span>}
            {open.id && (
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${open.is_active ? "bg-green-100 text-green-800" : "bg-neutral-200 text-neutral-600"}`}>
                {open.is_active ? (ar ? "ظاهر على الموقع" : "Live") : (ar ? "مسودة — مش ظاهر" : "Draft — hidden")}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" onClick={() => { setOpen(blank()); setErr(""); setOk(false); }}><Plus size={16} />{ar ? "باكدج جديد" : "New bundle"}</button>
        <Link href={`/${lang}/bundles`} target="_blank" className="btn border text-xs"><ExternalLink size={14} />{ar ? "صفحة الباكدجات على الموقع" : "Bundles page on the site"}</Link>
      </div>
      {!rows ? <div className="py-10 text-center text-neutral-400"><Loader2 className="mx-auto animate-spin" /></div> : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-neutral-500">{ar ? "مفيش باكدجات لسه." : "No bundles yet."}</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {rows.map((b) => {
            const img = mainImage(b);
            return (
              <li key={b.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border bg-neutral-50">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-sm font-black text-neutral-300">{(b.name_ar || b.name_en).slice(0, 1)}</span>
                  )}
                </div>
                <button className="min-w-0 flex-1 text-start" onClick={() => { setOpen(b); setOk(false); }}>
                  <p className="truncate text-sm font-bold">{ar ? (b.name_ar || b.name_en) : (b.name_en || b.name_ar)}</p>
                  <p className="text-xs text-neutral-500">
                    {b.items.length} {ar ? "منتج" : "products"} · {ar ? "السعر" : "price"} {Number(b.price).toFixed(0)} · {ar ? "قيمة المنتجات" : "parts"} {Number(b.parts_value).toFixed(0)}
                  </p>
                </button>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${b.is_active ? "bg-green-100 text-green-800" : "bg-neutral-200 text-neutral-600"}`}>
                  {b.is_active ? (ar ? "ظاهر" : "Live") : (ar ? "مسودة" : "Draft")}
                </span>
                <button className="text-neutral-500 hover:text-red-700" onClick={() => remove(b.id)} disabled={busy}><Trash2 size={16} /></button>
              </li>
            );
          })}
        </ul>
      )}
      {needsSql && (
        <Banner>
          {ar
            ? "الوصف والصور محتاجين ملف sql/24_web_bundles_pos.sql يتشغّل مرة واحدة في Supabase. الاسم والسعر والمنتجات اتحفظوا عادي."
            : "Descriptions and photos need sql/24_web_bundles_pos.sql run once in Supabase. Name, price and products were saved."}
        </Banner>
      )}
      {imgs === null && rows && rows.length > 0 && (
        <Banner>{ar ? "صور الباكدجات محتاجة ملف sql/24_web_bundles_pos.sql يتشغّل مرة واحدة في Supabase." : "Bundle photos need sql/24_web_bundles_pos.sql run once in Supabase."}</Banner>
      )}
      {err && <ErrorLine>{err}</ErrorLine>}
    </div>
  );
}

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "الباكدجات" : "Bundles"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
