"use client";
// Bundles: several products sold together at one price.
// The site shows the bundle saving; an order takes each part's stock and puts the
// difference on the sale's discount line, so the POS invoice matches the money.
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, Check, ChevronLeft, Loader2, Plus, Trash2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, type AdminSession } from "@/lib/admin";
import type { Lang } from "@/lib/types";

type Part = { product_id: string; name: string; qty: number; price: number };
type Bundle = { id: string; name_ar: string; name_en: string; image_url: string; price: number; is_active: boolean; parts_value: number; items: Part[] };
type Product = { kind: string; id: string; name: string; variants: { id: string; label: string; price: number }[] };

const blank = (): Bundle => ({ id: "", name_ar: "", name_en: "", image_url: "", price: 0, is_active: true, parts_value: 0, items: [] });

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [rows, setRows] = useState<Bundle[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [open, setOpen] = useState<Bundle | null>(null);
  const [pick, setPick] = useState({ product_id: "", qty: "1" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);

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
      await adminRpc("web_admin_bundle_save", {
        p_id: open.id || null, p_name_ar: open.name_ar, p_name_en: open.name_en,
        p_image_url: open.image_url, p_price: Number(open.price), p_is_active: open.is_active,
        p_items: open.items.map((i) => ({ product_id: i.product_id, qty: Number(i.qty) })),
      }, session.token, ar);
      setOk(true); await load(); setOpen(null);
    } catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  async function remove(id: string) {
    if (!confirm(ar ? "تحذف الباكدج؟" : "Delete this bundle?")) return;
    setBusy(true); setErr("");
    try { await adminRpc("web_admin_bundle_delete", { p_id: id }, session.token, ar); await load(); }
    catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  const partsValue = (b: Bundle) => b.items.reduce((s, i) => s + Number(i.price) * Number(i.qty), 0);

  if (open) {
    const pv = partsValue(open);
    const saving = pv - Number(open.price);
    return (
      <div className="max-w-3xl space-y-4">
        <button className="flex items-center gap-1 text-sm text-neutral-600" onClick={() => { setOpen(null); setErr(""); setOk(false); }}>
          <ChevronLeft size={16} className={ar ? "rotate-180" : ""} />{ar ? "رجوع للقايمة" : "Back to the list"}
        </button>
        <div className="space-y-3 rounded-xl border p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="text-xs font-bold">{ar ? "الاسم بالعربي" : "Name (Arabic)"}</span>
              <input className="input mt-1 w-full" value={open.name_ar} onChange={(e) => setOpen({ ...open, name_ar: e.target.value })} /></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "الاسم بالإنجليزي" : "Name (English)"}</span>
              <input className="input mt-1 w-full" dir="ltr" value={open.name_en} onChange={(e) => setOpen({ ...open, name_en: e.target.value })} /></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "سعر الباكدج" : "Bundle price"}</span>
              <input className="input mt-1 w-full" dir="ltr" inputMode="decimal" value={String(open.price)}
                onChange={(e) => setOpen({ ...open, price: Number(e.target.value.replace(/[^0-9.]/g, "")) || 0 })} /></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "لينك الصورة" : "Image URL"}</span>
              <input className="input mt-1 w-full" dir="ltr" value={open.image_url} onChange={(e) => setOpen({ ...open, image_url: e.target.value })} /></label>
          </div>

          <div className="rounded-lg bg-neutral-50 p-3 text-sm">
            {ar ? "قيمة المنتجات" : "Parts value"}: <b>{pv.toFixed(0)}</b>
            {" · "}{ar ? "توفير العميل" : "Customer saves"}: <b className={saving > 0 ? "text-green-700" : "text-red-700"}>{saving.toFixed(0)}</b>
            {saving <= 0 && <span className="ms-2 text-xs text-red-700">{ar ? "(السعر مش أقل من مجموع المنتجات)" : "(price is not below the parts total)"}</span>}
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
          <div className="flex items-center gap-3">
            <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
            {ok && <span className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتحفظ" : "Saved"}</span>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-4">
      <button className="btn btn-primary" onClick={() => { setOpen(blank()); setErr(""); setOk(false); }}><Plus size={16} />{ar ? "باكدج جديد" : "New bundle"}</button>
      {!rows ? <div className="py-10 text-center text-neutral-400"><Loader2 className="mx-auto animate-spin" /></div> : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-neutral-500">{ar ? "مفيش باكدجات لسه." : "No bundles yet."}</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {rows.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-3 p-3">
              <button className="min-w-0 flex-1 text-start" onClick={() => { setOpen(b); setOk(false); }}>
                <p className="truncate text-sm font-bold">{ar ? (b.name_ar || b.name_en) : (b.name_en || b.name_ar)}</p>
                <p className="text-xs text-neutral-500">
                  {b.items.length} {ar ? "منتج" : "products"} · {ar ? "السعر" : "price"} {Number(b.price).toFixed(0)} · {ar ? "قيمة المنتجات" : "parts"} {Number(b.parts_value).toFixed(0)}
                </p>
              </button>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${b.is_active ? "bg-green-100 text-green-800" : "bg-neutral-200 text-neutral-600"}`}>
                {b.is_active ? (ar ? "شغّال" : "Live") : (ar ? "متوقف" : "Paused")}
              </span>
              <button className="text-neutral-500 hover:text-red-700" onClick={() => remove(b.id)} disabled={busy}><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      )}
      {err && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{err}</p>}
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
