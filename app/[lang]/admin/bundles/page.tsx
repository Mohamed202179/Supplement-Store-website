"use client";
// الباكدجات: كذا منتج بيتباعوا مع بعض بسعر واحد.
// الموقع بيعرض التوفير، والأوردر بيوصل الـPOS بوسم الباندل على بنود الفاتورة
// (sql/24_web_bundles_pos.sql)، والمخزون بينزل من كل منتج جوه الباندل.
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowDown, ArrowUp, Check, ChevronLeft, ExternalLink, Loader2, Plus, RotateCcw, Trash2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, adminUploadImage, isMissingFn, type AdminSession } from "@/lib/admin";
import { Banner, ErrorLine } from "@/components/AdminUI";
import { ImageList, MAX_IMAGES, type Img } from "@/components/AdminImageList";
import VariantImg from "@/components/VariantImg";
import type { Lang } from "@/lib/types";
import { BUNDLE_ORDER_KEY, parseBundleOrder, sortBundlesByOrder } from "@/lib/bundles";
import { corruptJsonArray, CORRUPT_MSG } from "@/lib/corruptJson";

type Part = { product_id: string; name: string; qty: number; price: number };
type Bundle = {
  id: string; name_ar: string; name_en: string;
  description_ar: string; description_en: string;
  image_url: string; price: number; is_active: boolean; parts_value: number; items: Part[];
};
type Product = { kind: string; id: string; name: string; image_url?: string; brand?: string; variants: { id: string; label: string; price: number }[] };

const blank = (): Bundle => ({
  id: "", name_ar: "", name_en: "", description_ar: "", description_en: "",
  image_url: "", price: 0, is_active: true, parts_value: 0, items: [],
});

// نفس حقل السعر النصي بتاع أدمن المنتجات: أرقام عربية بتتحول وهي بتتكتب،
// والتحويل لرقم عند الحفظ بس، فـ«12.5» ما تبقاش 125 ومسح الخانة ما يبقاش صفر.
// الصفر والكسور قيم مقبولة زي ما هي.
function normDigits(t: string) {
  return t
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
    .replace(/٫/g, ".")
    .replace(/٬/g, "");
}
function parsePrice(raw: string): number | null {
  const t = normDigits(raw).trim();
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [rows, setRows] = useState<Bundle[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [imgs, setImgs] = useState<Record<string, Img[]> | null>(null);
  const [open, setOpen] = useState<Bundle | null>(null);
  const [pick, setPick] = useState({ product_id: "", qty: "1" });
  // بحث في قايمة المنتجات جوه محرر الباكدج: بيفلتر فورًا من غير أي طلب للسيرفر.
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  // مسودة سعر الباكدج كنص (نفس سبب أدمن المنتجات).
  const [priceText, setPriceText] = useState("");
  const editRef = useRef("");
  editRef.current = JSON.stringify({ open, priceText });
  const [needsSql, setNeedsSql] = useState(false);
  // ترتيب المالك اليدوي للباكدجات (ui_bundles_order) — نفس الترتيب اللي الموقع بيستخدمه.
  const [order, setOrder] = useState<string[]>([]);
  const [ordBusy, setOrdBusy] = useState(false);
  const [orderFailed, setOrderFailed] = useState(false);
  const [ordOk, setOrdOk] = useState(false);
  // فشل تحميل الباكدجات/المنتجات: الإنشاء مقفول لحد نجاح القراءة،
  // بدل «مفيش باكدجات» فوق محفوظ مش باين.
  const [loadFailed, setLoadFailed] = useState(false);

  const flat = useMemo(
    () => products.flatMap((p) => p.variants.map((v) => ({
      id: v.id, price: Number(v.price), label: p.name + (v.label ? ` — ${v.label}` : ""),
      name: p.name, variant: v.label || "", image: p.image_url || "", brand: p.brand || "",
    }))),
    [products],
  );
  // صورة المنتج وتفاصيله للبنود اللي جوه الباكدج، من نفس قايمة المنتجات المحمّلة.
  const byId = useMemo(() => Object.fromEntries(flat.map((v) => [v.id, v])), [flat]);
  // الفلترة محلية على القايمة المحمّلة — مفيش طلب لكل حرف.
  const pickList = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return flat;
    return flat.filter((v) => `${v.label} ${v.brand}`.toLowerCase().includes(needle));
  }, [flat, q]);

  const loadGen = useRef(0);
  async function load() {
    const gen = ++loadGen.current;
    setErr("");
    try {
      const [b, p] = await Promise.all([
        adminRpc<Bundle[]>("web_admin_bundles", {}, session.token, ar),
        adminRpc<Product[]>("web_admin_products", { p_search: null, p_limit: 500 }, session.token, ar),
      ]);
      if (gen !== loadGen.current) return;
      setRows(Array.isArray(b) ? b : []);
      setProducts(Array.isArray(p) ? p : []);
      setLoadFailed(false);
      if (Array.isArray(p) && p.length >= 500) setErr(ar ? "معروض أول 500 منتج بس في قايمة الاختيار — لو منتج مش باين، ده حد القايمة مش غيابه." : "Only the first 500 products are in the picker — a missing product may be past that limit.");
    } catch (e: any) { if (gen !== loadGen.current) return; setErr(e?.message || "error"); setLoadFailed(true); } // القائمة الحالية تفضل معروضة، الحفظ بس اللي يقفل
    // ترتيب الباكدجات: فشل القراءة بيقفل الحركة والحفظ، عشان ترتيب
    // افتراضي ما يكتبش فوق ترتيب المالك اليدوي.
    try {
      const v = await adminRpc<Record<string, string>>("web_admin_settings", {}, session.token, ar);
      if (gen !== loadGen.current) return;
      if (corruptJsonArray(v?.[BUNDLE_ORDER_KEY])) { setOrderFailed(true); setErr(ar ? CORRUPT_MSG.ar : CORRUPT_MSG.en); }
      else { setOrder(parseBundleOrder(v?.[BUNDLE_ORDER_KEY] ?? "")); setOrderFailed(false); }
    } catch { if (gen === loadGen.current) setOrderFailed(true); }
    // صور الباكدجات: لو الملف لسه مش متشغّل في القاعدة، بنكمّل من غير صور.
    try {
      const list = await adminRpc<{ bundle_id: string; image_url: string; position: number | string; is_main: boolean }[]>(
        "web_admin_bundle_images", {}, session.token, ar);
      const m: Record<string, Img[]> = {};
      for (const r of Array.isArray(list) ? list : []) {
        (m[r.bundle_id] ||= []).push({ image_url: r.image_url, position: Number(r.position) || 0, is_main: !!r.is_main });
      }
      for (const k of Object.keys(m)) m[k].sort((a, b) => a.position - b.position);
      if (gen !== loadGen.current) return;
      setImgs(m);
    } catch {
      if (gen === loadGen.current) setImgs(null);
    }
  }
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [session.token]);

  // القايمة بترتيب الموقع نفسه: اللي المالك رتّبه الأول، والباقي بالسعر.
  const list = useMemo(() => sortBundlesByOrder(rows ?? [], order), [rows, order]);

  async function saveOrder(next: string[]) {
    if (orderFailed) return;
    setOrdBusy(true); setErr(""); setOrdOk(false);
    try {
      await adminRpc("web_admin_settings_save", { p_values: { [BUNDLE_ORDER_KEY]: next.length ? JSON.stringify(next) : "" } }, session.token, ar);
      setOrder(next);
      setOrdOk(true);
      setTimeout(() => setOrdOk(false), 2500);
    } catch (e: any) { setErr(e?.message || "error"); } finally { setOrdBusy(false); }
  }

  // سهم فوق/تحت: بنبدّل مكانين في القايمة اللي شايفها وبنحفظها كلها.
  function move(id: string, dir: -1 | 1) {
    if (orderFailed || ordBusy) return;
    const ids = list.map((b) => b.id);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    void saveOrder(ids);
  }

  // أي تعديل في الباكدج بيصفّر «اتحفظ» عشان ما تفضلش معروضة على تعديل لسه ما اتحفظش.
  function patchOpen(patch: Partial<Bundle>) {
    setOk(false);
    setOpen((o) => (o ? { ...o, ...patch } : o));
  }

  function addPart() {
    if (!open || !pick.product_id) return;
    const v = flat.find((x) => x.id === pick.product_id);
    if (!v) return;
    const qty = Math.min(99, Math.max(1, Number(normDigits(pick.qty)) || 1));
    setOk(false);
    // منتج موجود أصلًا: الكمية بتتزود على اللي عنده بدل ما تستبدلها.
    const existing = open.items.find((i) => i.product_id === v.id);
    setOpen({
      ...open,
      items: existing
        ? open.items.map((i) => (i.product_id === v.id ? { ...i, qty: Math.min(99, Number(i.qty) + qty) } : i))
        : [...open.items, { product_id: v.id, name: v.label, qty, price: v.price }],
    });
    setPick({ product_id: "", qty: "1" });
  }

  async function save() {
    if (!open) return;
    if (loadFailed) { setErr(ar ? "التحميل فشل، فالحفظ مقفول لحد ما نقرا المحفوظ. حدّث الصفحة وحاول تاني." : "Loading failed, so saving is locked until the saved data loads. Refresh and try again."); return; }
    if (!open.name_ar.trim() && !open.name_en.trim()) { setErr(ar ? "اكتب اسم الباكدج (عربي أو إنجليزي) قبل الحفظ." : "Type the bundle name (Arabic or English) before saving."); return; }
    if (!open.items.length) { setErr(ar ? "ضيف منتج واحد على الأقل قبل الحفظ." : "Add at least one product before saving."); return; }
    if (open.items.some((i) => !Number.isInteger(Number(i.qty)) || Number(i.qty) < 1 || Number(i.qty) > 99)) {
      setErr(ar ? "كمية كل منتج لازم تكون رقم صحيح من ١ لـ٩٩." : "Each product quantity must be a whole number from 1 to 99."); return;
    }
    const price = parsePrice(priceText);
    if (price === null) {
      setErr(ar ? "سعر الباكدج فاضي أو مش رقم صحيح. اكتب السعر (الصفر والكسور مسموحين) وبعدين احفظ." : "The bundle price is empty or not a valid number. Type the price (zero and fractions are allowed), then save.");
      return;
    }
    const snapAtSave = editRef.current;
    setBusy(true); setErr(""); setOk(false);
    try {
      const args = {
        p_id: open.id || null,
        p_name_ar: open.name_ar, p_name_en: open.name_en,
        p_image_url: open.image_url, p_price: price, p_is_active: open.is_active,
        p_items: open.items.map((i) => ({ product_id: i.product_id, qty: Number(i.qty) })),
      };
      let r: { id?: string } | null = null;
      try {
        r = await adminRpc<{ id?: string }>("web_admin_bundle_save", {
          ...args,
          p_description_ar: open.description_ar, p_description_en: open.description_en,
        }, session.token, ar);
      } catch (e: any) {
        // القاعدة لسه على نسخة الدالة القديمة (من غير الوصف): بنحفظ من غير الوصف
        // وبنقول له إن الملف محتاج يتشغّل، بدل ما الحفظ يفشل.
        if (!isMissingFn(e)) throw e;
        r = await adminRpc<{ id?: string }>("web_admin_bundle_save", args, session.token, ar);
        setNeedsSql(true);
      }
      if (editRef.current !== snapAtSave) {
        // تعديل أثناء الحفظ ما يتمسحش بإعادة كتابة اللقطة القديمة فوقه.
        setOk(false);
        setErr(ar ? "اتحفظ اللي كان مكتوب وقت ما دوست حفظ، بس فيه تعديلات اتعملت أثناء الحفظ ولسه ما اتحفظتش — دوس حفظ تاني." : "What was on screen when you pressed Save was saved, but edits made during saving are not saved yet — press Save again.");
        if (r?.id && !open.id) setOpen((cur) => (cur ? { ...cur, id: String(r.id) } : cur));
      } else {
        setOk(true);
        setPriceText(String(price));
        // الباندل الجديد بيرجع id، فبنفضل في نفس الشاشة عشان يرفع صوره على طول.
        setOpen({ ...open, price, id: r?.id ? String(r.id) : open.id });
      }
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
    // رد فارغ رغم نجاح الحفظ ما يمسحش الجاليري من الشاشة: بنفضل على
    // القايمة المرسلة لحد إعادة قراءة، فإضافة تالية ما تحفظش صورة واحدة فوق الكل.
    setImgs((prev) => ({ ...(prev ?? {}), [bundleId]: saved.length ? saved : next }));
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
    const draftPrice = parsePrice(priceText);
    const saving = pv - (draftPrice ?? 0);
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
              <input className="input mt-1 w-full" value={open.name_ar} onChange={(e) => patchOpen({ name_ar: e.target.value })} /></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "الاسم بالإنجليزي" : "Name (English)"}</span>
              <input className="input mt-1 w-full" dir="ltr" value={open.name_en} onChange={(e) => patchOpen({ name_en: e.target.value })} /></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "سعر الباكدج" : "Bundle price"}</span>
              <input className="input mt-1 w-full" dir="ltr" inputMode="decimal" value={priceText}
                onChange={(e) => { setOk(false); setPriceText(normDigits(e.target.value)); }} /></label>
            <label className="flex items-center justify-between gap-2 rounded-lg border p-3">
              <span className="text-xs font-bold">{ar ? "منشور على الموقع" : "Published on the site"}</span>
              <input type="checkbox" className="h-5 w-5" checked={open.is_active}
                onChange={(e) => patchOpen({ is_active: e.target.checked })} />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="text-xs font-bold">{ar ? "الوصف بالعربي" : "Description (Arabic)"}</span>
              <textarea className="input mt-1 w-full" rows={3} value={open.description_ar}
                onChange={(e) => patchOpen({ description_ar: e.target.value })} /></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "الوصف بالإنجليزي" : "Description (English)"}</span>
              <textarea className="input mt-1 w-full" rows={3} dir="ltr" value={open.description_en}
                onChange={(e) => patchOpen({ description_en: e.target.value })} /></label>
          </div>

          <label className="block"><span className="text-xs font-bold">{ar ? "لينك الصورة" : "Image URL"}</span>
            <input className="input mt-1 w-full" dir="ltr" value={open.image_url} placeholder="https://..."
              onChange={(e) => patchOpen({ image_url: e.target.value })} />
            <span className="mt-1 block text-[11px] text-neutral-500">
              {ar ? "الصورة الواحدة القديمة. لو ضفت صور تحت، الأساسية هي اللي تظهر مكانها." : "The old single image. With photos below, the main one shows instead."}
            </span></label>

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
            {open.items.map((i) => {
              const info = byId[i.product_id];
              const img = info?.image || "";
              return (
                <div key={i.product_id} className="flex items-center gap-3 rounded-lg border p-2 text-sm">
                  <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border bg-neutral-50">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <VariantImg src={img} alt="" sizes="44px" className="h-full w-full object-contain" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-sm font-black text-neutral-300">{i.name.slice(0, 1)}</span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{info?.name || i.name}</span>
                    <span className="block truncate text-[11px] text-neutral-500">
                      {[info?.variant, `${Number(i.price).toFixed(0)} ${ar ? "ج.م" : "EGP"} × ${i.qty}`].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <input className="input !w-16 shrink-0" dir="ltr" inputMode="numeric" value={String(i.qty)}
                    onChange={(e) => patchOpen({ items: open.items.map((x) => (x.product_id === i.product_id ? { ...x, qty: Math.min(99, Math.max(1, Number(normDigits(e.target.value).replace(/[^0-9]/g, "")) || 1)) } : x)) })} />
                  <span className="shrink-0 text-xs font-bold text-neutral-700">{Number(Number(i.price) * Number(i.qty)).toFixed(0)}</span>
                  <button className="text-neutral-500 hover:text-red-700" onClick={() => patchOpen({ items: open.items.filter((x) => x.product_id !== i.product_id) })}><Trash2 size={15} /></button>
                </div>
              );
            })}
            <div className="space-y-2 rounded-lg border border-dashed p-2">
              <input className="input w-full" value={q} onChange={(e) => setQ(e.target.value)}
                placeholder={ar ? "ابحث باسم المنتج أو الماركة…" : "Search by product or brand…"} />
              {pickList.length === 0 && q.trim() !== "" && (
                <p className="px-1 text-xs text-neutral-600">{ar ? "مفيش منتج بالاسم ده." : "No product matches that."}</p>
              )}
            <div className="flex flex-wrap items-end gap-2">
              <select className="input flex-1" value={pick.product_id} onChange={(e) => setPick({ ...pick, product_id: e.target.value })}>
                <option value="">{ar ? "ضيف منتج…" : "Add a product…"}</option>
                {pickList.map((v) => <option key={v.id} value={v.id}>{v.label} — {v.price}</option>)}
              </select>
              <input className="input !w-20 shrink-0" dir="ltr" inputMode="numeric" value={pick.qty} onChange={(e) => setPick({ ...pick, qty: e.target.value.replace(/[^0-9]/g, "") })} />
              <button className="btn border" onClick={addPart}><Plus size={16} />{ar ? "ضيف" : "Add"}</button>
            </div>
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
        <button className="btn btn-primary" disabled={loadFailed} onClick={() => { setOpen(blank()); setPriceText(""); setErr(""); setOk(false); }}><Plus size={16} />{ar ? "باكدج جديد" : "New bundle"}</button>
        <Link href={`/${lang}/bundles`} target="_blank" className="btn border text-xs"><ExternalLink size={14} />{ar ? "صفحة الباكدجات على الموقع" : "Bundles page on the site"}</Link>
        {order.length > 0 && (
          <button className="btn border text-xs" onClick={() => saveOrder([])} disabled={ordBusy || orderFailed}>
            <RotateCcw size={14} />{ar ? "ترتيب افتراضي (بالسعر)" : "Default order (by price)"}
          </button>
        )}
        {ordOk && <span className="flex items-center gap-1 text-xs font-bold text-green-700"><Check size={14} />{ar ? "الترتيب اتحفظ" : "Order saved"}</span>}
      </div>
      {orderFailed && (
        <Banner>
          {ar ? "مش قادرين نحمّل ترتيب الباكدجات المحفوظ، فالحركة مقفولة عشان الترتيب اليدوي ما يتمسحش. " : "Could not load the saved bundle order, so moving is locked. "}
          <button type="button" className="font-bold underline" onClick={() => void load()}>{ar ? "حاول تاني" : "Try again"}</button>
        </Banner>
      )}
      {rows && rows.length > 1 && (
        <p className="rounded-lg bg-neutral-50 p-2 text-[11px] text-neutral-600">
          {ar
            ? "الترتيب هنا هو ترتيب الموقع: اللي فوق بيظهر الأول في الرئيسية وفي صفحة الباكدجات. غيّره بالأسهم."
            : "This order is the site order: the one on top shows first on the home page and the bundles page. Change it with the arrows."}
        </p>
      )}
      {!rows ? <div className="py-10 text-center text-neutral-400"><Loader2 className="mx-auto animate-spin" /></div> : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-neutral-500">{ar ? "مفيش باكدجات لسه." : "No bundles yet."}</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {list.map((b, bi) => {
            const img = mainImage(b);
            return (
              <li key={b.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border bg-neutral-50">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <VariantImg src={img} alt="" sizes="48px" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-sm font-black text-neutral-300">{(b.name_ar || b.name_en).slice(0, 1)}</span>
                  )}
                </div>
                <button className="min-w-0 flex-1 text-start" onClick={() => { setOpen(b); setPriceText(String(b.price)); setOk(false); }}>
                  <p className="truncate text-sm font-bold">{ar ? (b.name_ar || b.name_en) : (b.name_en || b.name_ar)}</p>
                  <p className="text-xs text-neutral-500">
                    {b.items.length} {ar ? "منتج" : "products"} · {ar ? "السعر" : "price"} {Number(b.price).toFixed(0)} · {ar ? "قيمة المنتجات" : "parts"} {Number(b.parts_value).toFixed(0)}
                  </p>
                </button>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${b.is_active ? "bg-green-100 text-green-800" : "bg-neutral-200 text-neutral-600"}`}>
                  {b.is_active ? (ar ? "ظاهر" : "Live") : (ar ? "مسودة" : "Draft")}
                </span>
                <span className="flex items-center gap-1">
                  <button className="rounded border p-1 text-neutral-600 disabled:opacity-30" title={ar ? "طلّعه فوق" : "Move up"}
                    onClick={() => move(b.id, -1)} disabled={ordBusy || orderFailed || bi === 0}><ArrowUp size={14} /></button>
                  <button className="rounded border p-1 text-neutral-600 disabled:opacity-30" title={ar ? "نزّله تحت" : "Move down"}
                    onClick={() => move(b.id, 1)} disabled={ordBusy || orderFailed || bi === list.length - 1}><ArrowDown size={14} /></button>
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
