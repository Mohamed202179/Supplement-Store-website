"use client";
// Products he can edit from the site. Same rows the POS uses: a group with its
// variants (flavour/size), each with a price and an active switch.
// Cost, barcode and stock are never loaded here - the RPC does not return them.
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { AlertCircle, Check, ChevronLeft, Loader2, Search } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, type AdminSession } from "@/lib/admin";
import type { Lang } from "@/lib/types";

type Variant = { id: string; label: string; flavor: string; size: string; price: number; stock: number; active: boolean };
type Product = { kind: "group" | "single"; id: string; name: string; image_url: string; category_id: string | null; brand: string; variants: Variant[] };
type Cat = { id: string; name: string };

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

  useEffect(() => {
    let live = true;
    adminRpc<Cat[]>("web_admin_categories", {}, session.token, ar).then((c) => { if (live) setCats(Array.isArray(c) ? c : []); }).catch(() => {});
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
                placeholder="https://..." /></label>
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

          <div className="space-y-2">
            <p className="text-xs font-black text-brand-700">{ar ? "الأنواع والأسعار" : "Variants and prices"}</p>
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
                <p className="text-[11px] text-neutral-500 sm:col-span-4">
                  {ar ? "المخزون" : "Stock"}: {v.stock}
                </p>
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
