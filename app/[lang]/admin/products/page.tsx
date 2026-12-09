"use client";
// Products he can edit from the site. Same rows the POS uses: a group with its
// variants (flavour/size), each with a price and an active switch.
// Cost, barcode and stock are never loaded here - the RPC does not return them.
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { AlertCircle, Check, ChevronLeft, Loader2, Search } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, adminUploadImage, isMissingFn, type AdminSession } from "@/lib/admin";
import { Banner, ErrorLine, RowTools, SavedLine } from "@/components/AdminUI";
import type { Lang } from "@/lib/types";

type Variant = { id: string; label: string; flavor: string; size: string; price: number; stock: number; active: boolean };
type Product = { kind: "group" | "single"; id: string; name: string; image_url: string; category_id: string | null; brand: string; variants: Variant[] };
type Cat = { id: string; name: string };
// صور المنتج الزيادة: نفس الشكل اللي دالة الحفظ بترجّعه (sql/17_web_product_images.sql).
type Img = { image_url: string; position: number; is_main: boolean };

// أقصى عدد صور للمنتج الواحد. نفس الرقم في دالة الحفظ.
const MAX_IMAGES = 12;

// صور مجموعة المنتج أو صور نوع واحد: نفس الشكل والزرارين في الحالتين.
// كل تعديل بيتحفظ فورًا عن طريق onChange، عشان ما يستنّاش زرار «حفظ» المنتج.
function ImageList({ ar, list, empty, sqlFile, onChange, upload }: {
  ar: boolean;
  list: Img[] | null;
  empty: string;
  sqlFile: string;
  onChange: (next: Img[]) => Promise<void>;
  upload: (file: File) => Promise<string>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState("");
  const items = list ?? [];

  async function run(next: Img[]) {
    setBusy(true); setError(""); setSaved(false);
    try {
      await onChange(next);
      setDraft("");
      setSaved(true);
    } catch (e: any) {
      if (isMissingFn(e)) {
        setError(ar
          ? `قاعدة البيانات لسه محتاجة ملف ${sqlFile} يتشغّل مرة واحدة في Supabase.`
          : `The database still needs ${sqlFile} run once in Supabase.`);
      } else setError(e?.message || "error");
    } finally { setBusy(false); }
  }

  async function pickFiles(files: File[]) {
    if (!files.length) return;
    const room = MAX_IMAGES - items.length;
    if (room <= 0) { setError(ar ? `أقصى عدد صور ${MAX_IMAGES}` : `Up to ${MAX_IMAGES} photos`); return; }
    const chosen = files.slice(0, room);
    setBusy(true); setError(""); setSaved(false);
    try {
      const urls: string[] = [];
      for (const f of chosen) urls.push(await upload(f));
      const next: Img[] = [...items, ...urls.map((u) => ({ image_url: u, position: 0, is_main: false }))];
      if (!next.some((x) => x.is_main)) next[0].is_main = true;
      await onChange(next);
      setSaved(true);
      if (files.length > room) setError(ar ? `رفعت أول ${room} صور بس (الحد ${MAX_IMAGES}).` : `Only the first ${room} were uploaded (limit ${MAX_IMAGES}).`);
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(false); }
  }

  function addUrl() {
    const url = draft.trim();
    if (!url) return;
    if (!/^(https?:\/\/|\/)/i.test(url)) {
      setError(ar ? "اللينك لازم يبدأ بـ https:// أو /" : "The link must start with https:// or /");
      return;
    }
    if (items.length >= MAX_IMAGES) return;
    if (items.some((x) => x.image_url === url)) {
      setError(ar ? "الصورة دي مضافة بالفعل" : "That photo is already in the list");
      return;
    }
    void run([...items, { image_url: url, position: 0, is_main: items.length === 0 }]);
  }

  function move(i: number, dir: -1 | 1) {
    const next = [...items];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    void run(next);
  }

  return (
    <>
      {list === null && <p className="mt-2 text-[11px] text-neutral-400">…</p>}
      {list !== null && items.length === 0 && (
        <p className="mt-2 rounded-lg bg-neutral-50 p-3 text-[11px] text-neutral-500">{empty}</p>
      )}
      {items.map((im, i) => (
        <div key={im.image_url} className="mt-2 flex flex-wrap items-center gap-3 rounded-lg border p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={im.image_url} alt="" className="h-14 w-14 shrink-0 rounded bg-neutral-100 object-contain" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold">
              {im.is_main ? (ar ? "الصورة الأساسية" : "Main photo") : (ar ? `صورة ${i + 1}` : `Photo ${i + 1}`)}
            </p>
            <p className="truncate text-[11px] text-neutral-500" dir="ltr">{im.image_url}</p>
          </div>
          <div className="flex items-center gap-1">
            {!im.is_main && (
              <button type="button" className="rounded border px-2 py-1 text-[11px] font-bold" disabled={busy}
                onClick={() => void run(items.map((x, k) => ({ ...x, is_main: k === i })))}>{ar ? "خليها الأساسية" : "Make main"}</button>
            )}
            <RowTools ar={ar} index={i} count={items.length}
              onUp={() => move(i, -1)}
              onDown={() => move(i, 1)}
              onDelete={() => {
                const next = items.filter((_, k) => k !== i);
                if (next.length && !next.some((x) => x.is_main)) next[0].is_main = true;
                void run(next);
              }} />
          </div>
        </div>
      ))}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className={`btn btn-outline cursor-pointer py-1 text-xs ${busy || items.length >= MAX_IMAGES ? "opacity-50" : ""}`}>
          {busy ? "…" : (ar ? "ارفع صور من جهازك" : "Upload photos")}
          <input type="file" accept="image/*" multiple className="hidden" disabled={busy || items.length >= MAX_IMAGES}
            onChange={(e) => {
              const input = e.currentTarget;
              const picked = Array.from(input.files ?? []);
              input.value = "";
              void pickFiles(picked);
            }} />
        </label>
        <span className="text-[11px] text-neutral-500">{items.length}/{MAX_IMAGES}</span>
      </div>

      <div className="mt-2 flex gap-2">
        <input className="input flex-1 text-xs" dir="ltr" placeholder="https://…" value={draft}
          onChange={(e) => setDraft(e.target.value)} />
        <button type="button" className="btn btn-outline py-1 text-xs"
          disabled={busy || !draft.trim() || items.length >= MAX_IMAGES}
          onClick={addUrl}>{ar ? "ضيف اللينك" : "Add link"}</button>
      </div>

      {error && <div className="mt-2"><ErrorLine>{error}</ErrorLine></div>}
      {saved && <div className="mt-2"><SavedLine ar={ar} /></div>}
    </>
  );
}

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  // بييجي من زرار "تعديل المنتج" في صفحة المنتج على الموقع: variant=<id>.
  const wantVariant = useSearchParams()?.get("variant") || "";
  const [items, setItems] = useState<Product[] | null>(null);
  const [cats, setCats] = useState<Cat[]>([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  // صور المنتجات: product_id ← صوره مرتّبة. null = لسه بتتحمّل.
  const [imgs, setImgs] = useState<Record<string, Img[]> | null>(null);
  const [imgNeedsSql, setImgNeedsSql] = useState(false);
  // صور الأنواع: variant_id ← صوره مرتّبة (sql/22_web_variant_images.sql).
  const [vImgs, setVImgs] = useState<Record<string, Img[]> | null>(null);
  const [vNeedsSql, setVNeedsSql] = useState(false);

  useEffect(() => {
    let live = true;
    adminRpc<Cat[]>("web_admin_categories", {}, session.token, ar).then((c) => { if (live) setCats(Array.isArray(c) ? c : []); }).catch(() => {});
    return () => { live = false; };
  }, [session.token, ar]);

  // صور المنتجات كلها مرة واحدة: الشاشة بتجمّعها بالمنتج اللي بيفتح.
  useEffect(() => {
    let live = true;
    adminRpc<{ product_id: string; image_url: string; position: number | string; is_main: boolean }[]>("web_admin_product_images", {}, session.token, ar)
      .then((rows) => {
        if (!live) return;
        const m: Record<string, Img[]> = {};
        for (const r of Array.isArray(rows) ? rows : []) {
          (m[r.product_id] ||= []).push({ image_url: r.image_url, position: Number(r.position) || 0, is_main: !!r.is_main });
        }
        for (const k of Object.keys(m)) m[k].sort((a, b) => a.position - b.position);
        setImgs(m);
      })
      .catch((e: any) => {
        if (!live) return;
        setImgs({});
        if (isMissingFn(e)) setImgNeedsSql(true);
        else setError(e?.message || "error");
      });
    return () => { live = false; };
  }, [session.token, ar]);

  // صور الأنواع كلها مرة واحدة، بنفس طريقة صور المنتجات.
  useEffect(() => {
    let live = true;
    adminRpc<{ variant_id: string; image_url: string; position: number | string; is_main: boolean }[]>("web_admin_variant_images", {}, session.token, ar)
      .then((rows) => {
        if (!live) return;
        const m: Record<string, Img[]> = {};
        for (const r of Array.isArray(rows) ? rows : []) {
          (m[r.variant_id] ||= []).push({ image_url: r.image_url, position: Number(r.position) || 0, is_main: !!r.is_main });
        }
        for (const k of Object.keys(m)) m[k].sort((a, b) => a.position - b.position);
        setVImgs(m);
      })
      .catch((e: any) => {
        if (!live) return;
        setVImgs({});
        if (isMissingFn(e)) setVNeedsSql(true);
        else setError(e?.message || "error");
      });
    return () => { live = false; };
  }, [session.token, ar]);

  useEffect(() => {
    let live = true;
    setItems(null);
    const t = setTimeout(() => {
      adminRpc<Product[]>("web_admin_products", { p_search: q.trim() || null, p_limit: 300 }, session.token, ar)
        .then((v) => {
          if (!live) return;
          const list = Array.isArray(v) ? v : [];
          setItems(list);
          if (wantVariant) {
            const hit = list.find((x) => x.variants.some((y) => y.id === wantVariant));
            if (hit) setOpen(hit);
          }
        })
        .catch((e: any) => { if (live) { setError(e?.message || "error"); setItems([]); } });
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [session.token, ar, q]);

  function patch(p: Partial<Product>) {
    setSaved(false);
    setOpen((o) => (o ? { ...o, ...p } : o));
  }
  function patchVariant(id: string, v: Partial<Variant>) {
    setSaved(false);
    setOpen((o) => (o ? { ...o, variants: o.variants.map((x) => (x.id === id ? { ...x, ...v } : x)) } : o));
  }

  // رد دالة الحفظ: الصور زي ما اتسجلت في قاعدة البيانات، بترتيبها.
  function savedImgs(r: { images?: { image_url: string; position: number | string; is_main: boolean }[] } | null): Img[] {
    return (Array.isArray(r?.images) ? r!.images! : [])
      .map((x) => ({ image_url: x.image_url, position: Number(x.position) || 0, is_main: !!x.is_main }))
      .sort((a, b) => a.position - b.position);
  }

  // كل تعديل في صور المنتج بيتحفظ فورًا (دالة واحدة بتحل القايمة كلها)،
  // عشان الترتيب والأساسية والحذف ما يستنّوش زرار «حفظ» بتاع بيانات المنتج.
  async function saveImgs(productId: string, next: Img[]) {
    const r = await adminRpc<{ images?: { image_url: string; position: number | string; is_main: boolean }[] }>(
      "web_admin_product_images_save",
      { p_product_id: productId, p_images: next.map((x, i) => ({ image_url: x.image_url, position: i + 1, is_main: x.is_main })) },
      session.token, ar);
    const done = savedImgs(r);
    setImgs((m) => ({ ...(m || {}), [productId]: done.length ? done : next }));
  }

  // نفس الحكاية لصور نوع واحد، على جدول الأنواع.
  async function saveVImgs(variantId: string, next: Img[]) {
    const r = await adminRpc<{ images?: { image_url: string; position: number | string; is_main: boolean }[] }>(
      "web_admin_variant_images_save",
      { p_variant_id: variantId, p_images: next.map((x, i) => ({ image_url: x.image_url, position: i + 1, is_main: x.is_main })) },
      session.token, ar);
    const done = savedImgs(r);
    setVImgs((m) => ({ ...(m || {}), [variantId]: done.length ? done : next }));
  }

  async function save() {
    if (!open) return;
    setBusy(true); setError("");
    try {
      await adminRpc("web_admin_product_save", {
        p_kind: open.kind, p_id: open.id, p_name: open.name, p_image_url: open.image_url,
        p_category_id: open.category_id || null,
        p_variants: open.variants.map((v) => ({ id: v.id, price: Number(v.price), active: v.active, flavor: v.flavor, size: v.size })),
      }, session.token, ar);
      setSaved(true);
      setItems((list) => (list || []).map((p) => (p.id === open.id ? open : p)));
    } catch (e: any) { setError(e?.message || "error"); } finally { setBusy(false); }
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex items-center gap-2 rounded-xl border px-3">
        <Search size={16} className="text-neutral-400" />
        <input className="w-full bg-transparent py-2 text-sm outline-none" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder={ar ? "دوّر على منتج بالاسم" : "Search products by name"} />
      </div>

      {!items ? (
        <div className="py-12 text-center text-neutral-400"><Loader2 className="mx-auto animate-spin" /></div>
      ) : open ? (
        <div className="space-y-4 rounded-xl border p-5">
          <button className="flex items-center gap-1 text-sm text-neutral-600" onClick={() => { setOpen(null); setSaved(false); setError(""); }}>
            <ChevronLeft size={16} className={ar ? "rotate-180" : ""} />{ar ? "رجوع للقايمة" : "Back to the list"}
          </button>

          <label className="block"><span className="text-xs font-bold">{ar ? "اسم المنتج" : "Product name"}</span>
            <input className="input mt-1 w-full" value={open.name} onChange={(e) => patch({ name: e.target.value })} /></label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="text-xs font-bold">{ar ? "لينك الصورة" : "Image URL"}</span>
              <input className="input mt-1 w-full" dir="ltr" value={open.image_url} onChange={(e) => patch({ image_url: e.target.value })}
                placeholder="https://..." />
              <span className="mt-1 block text-[11px] text-neutral-500">
                {ar ? "الصورة الواحدة القديمة. لو ضفت صور تحت، الأساسية هي اللي تظهر مكانها." : "The old single image. With photos below, the main one shows instead."}
              </span></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "القسم" : "Category"}</span>
              <select className="input mt-1 w-full" value={open.category_id ?? ""} onChange={(e) => patch({ category_id: e.target.value || null })}>
                <option value="">{ar ? "بدون قسم" : "No category"}</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select></label>
          </div>

          {open.image_url.trim() !== "" && (
            <div className="rounded-lg bg-neutral-100 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={open.image_url} alt={open.name} className="h-24 w-24 rounded object-contain" />
            </div>
          )}

          <div className="rounded-xl border p-4">
            <p className="text-xs font-black text-brand-700">{ar ? "صور المنتج (جاليري)" : "Product photos (gallery)"}</p>
            <p className="mt-1 text-[11px] text-neutral-500">
              {ar
                ? "ضيف صور المنتج من جهازك أو بلينك، رتّبهم بالأسهم، وحدّد الصورة الأساسية. الأساسية هي أول صورة في صفحة المنتج وهي اللي تظهر في الكروت. من غير صور هنا، المنتج بيفضل بلينك الصورة اللي فوق زي دلوقتي."
                : "Add product photos from your device or by link, reorder them with the arrows, and pick the main one. The main photo leads the product page and is what the cards show. With no photos here the product keeps the single image URL above, exactly as now."}
            </p>

            {imgNeedsSql && (
              <div className="mt-2">
                <Banner>{ar ? "قاعدة البيانات لسه محتاجة ملف sql/17_web_product_images.sql يتشغّل مرة واحدة في Supabase." : "The database still needs sql/17_web_product_images.sql run once in Supabase."}</Banner>
              </div>
            )}

            <ImageList ar={ar} list={imgs === null ? null : (imgs[open.id] ?? [])}
              empty={ar ? "مفيش صور زيادة للمنتج ده. اللي فوق هي الصورة الوحيدة." : "No extra photos for this product. The URL above is the only image."}
              sqlFile="sql/17_web_product_images.sql"
              onChange={(next) => saveImgs(open.id, next)}
              upload={(f) => adminUploadImage(f, "products", session.token)} />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-black text-brand-700">{ar ? "الأنواع والأسعار" : "Variants and prices"}</p>
            <p className="text-[11px] text-neutral-500">
              {ar
                ? "تحت كل نوع صوره لوحده: العميل لما يختار النوع ده في صفحة المنتج بيشوف صوره. النوع اللي من غير صور بيفضل على صور المنتج فوق."
                : "Each variant has its own photos: when a customer picks that variant on the product page they see its photos. A variant with no photos keeps the product photos above."}
            </p>
            {vNeedsSql && (
              <Banner>{ar ? "صور الأنواع محتاجة ملف sql/22_web_variant_images.sql يتشغّل مرة واحدة في Supabase. لحد ما يتشغّل، صور المنتج فوق شغالة زي دلوقتي." : "Variant photos need sql/22_web_variant_images.sql run once in Supabase. Until then the product photos above work as now."}</Banner>
            )}
            {open.variants.map((v) => (
              <div key={v.id} className="grid items-end gap-2 rounded-lg bg-neutral-50 p-3 sm:grid-cols-[1fr_1fr_120px_90px]">
                <label className="block"><span className="text-[11px] font-bold">{ar ? "النكهة" : "Flavour"}</span>
                  <input className="input mt-1 w-full" value={v.flavor} onChange={(e) => patchVariant(v.id, { flavor: e.target.value })} /></label>
                <label className="block"><span className="text-[11px] font-bold">{ar ? "الحجم" : "Size"}</span>
                  <input className="input mt-1 w-full" value={v.size} onChange={(e) => patchVariant(v.id, { size: e.target.value })} /></label>
                <label className="block"><span className="text-[11px] font-bold">{ar ? "السعر" : "Price"}</span>
                  <input className="input mt-1 w-full" dir="ltr" inputMode="decimal" value={String(v.price)}
                    onChange={(e) => patchVariant(v.id, { price: Number(e.target.value.replace(/[^0-9.]/g, "")) || 0 })} /></label>
                <label className="flex items-center gap-2 pb-2 text-xs font-bold">
                  <input type="checkbox" checked={v.active} onChange={(e) => patchVariant(v.id, { active: e.target.checked })} />
                  {ar ? "ظاهر" : "Live"}
                </label>
                <div className="sm:col-span-4">
                  <p className="text-[11px] text-neutral-500">
                    {ar ? "المخزون" : "Stock"}: {v.stock}
                  </p>
                  <div className="mt-1 rounded-lg border border-dashed bg-white p-2">
                    <p className="text-[11px] font-bold text-brand-700">
                      {ar ? "صور النوع ده (اختياري)" : "Photos for this variant (optional)"}
                    </p>
                    <ImageList ar={ar} list={vImgs === null ? null : (vImgs[v.id] ?? [])}
                      empty={ar ? "من غير صور خاصة، النوع ده بياخد صور المنتج." : "No photos of its own, so this variant uses the product photos."}
                      sqlFile="sql/22_web_variant_images.sql"
                      onChange={(next) => saveVImgs(v.id, next)}
                      upload={(f) => adminUploadImage(f, "products", session.token)} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {error && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{error}</p>}
          <div className="flex items-center gap-3">
            <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
            {saved && <span className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتحفظ" : "Saved"}</span>}
          </div>
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-neutral-500">
          {ar ? "مفيش منتجات مطابقة." : "No matching products."}
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {items.map((p) => (
            <li key={p.kind + p.id}>
              <button className="flex w-full items-center gap-3 p-3 text-start hover:bg-neutral-50" onClick={() => { setOpen(p); setSaved(false); setError(""); }}>
                <span className="h-10 w-10 shrink-0 rounded bg-neutral-100">
                  {p.image_url ? (/* eslint-disable-next-line @next/next/no-img-element */ <img src={p.image_url} alt="" className="h-10 w-10 rounded object-contain" />) : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{p.name}</span>
                  <span className="block text-xs text-neutral-500">
                    {p.variants.length} {ar ? "نوع" : p.variants.length === 1 ? "variant" : "variants"} ·{" "}
                    {p.variants.filter((v) => v.active).length} {ar ? "ظاهر" : "live"} ·{" "}
                    {ar ? "من" : "from"} {Math.min(...p.variants.map((v) => Number(v.price))).toFixed(0)} {ar ? "ج.م" : "EGP"}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "المنتجات" : "Products"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
