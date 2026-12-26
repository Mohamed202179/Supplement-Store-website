"use client";
// Offers: a reduction on one product, live between two dates.
// The site price becomes base price minus the best live offer; the POS catalog is untouched.
// «سعر البيع» هو الطريقة الأساسية: المالك بيكتب السعر النهائي (٩٣٥) والنسبة بتتحسب لوحدها،
// والعرض بينزل على كل أنواع المنتج بنفس النسبة — فأرخص نوع (اللي البانر وصفحة المنتج
// بيعرضوه) بيطلع بالظبط السعر اللي كتبه. النسبة والمبلغ لسه موجودين زي الأول.
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, Check, Loader2, Plus, Trash2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, type AdminSession } from "@/lib/admin";
import type { Lang } from "@/lib/types";

type Offer = { id: string; product_id: string; product_name: string; base_price: number; kind: "percent" | "amount"; value: number; starts_at: string | null; ends_at: string | null; is_active: boolean; group_id?: string; variant_label?: string | null };
type Variant = { id: string; label: string; price: number };
type Product = { kind: string; id: string; name: string; variants: { id: string; label: string; price: number }[] };

// صف واحد في الشاشة = عرض واحد على منتج واحد، حتى لو الجدول فيه صف لكل نوع.
type OfferRow = {
  key: string; name: string; base: number; kind: "percent" | "amount"; value: number;
  starts: string | null; ends: string | null; active: boolean; variants: number;
  items: { id: string; product_id: string }[];
};

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [form, setForm] = useState({ mode: "price" as "price" | "simple", product_id: "", kind: "percent" as "percent" | "amount", value: "10", sale_price: "", starts_at: "", ends_at: "" });

  const flat = useMemo(() => products.flatMap((p) => p.variants.map((v) => ({ id: v.id, price: v.price, label: p.name + (v.label ? ` — ${v.label}` : "") }))), [products]);
  // المنتج كوحدة (بأنواعه) — للعرض بسعر البيع.
  const groups = useMemo(() => products.map((p) => {
    const prices = p.variants.map((v) => Number(v.price)).filter((n) => Number.isFinite(n) && n > 0);
    return { id: p.id, name: p.name, price: prices.length ? Math.min(...prices) : 0, sizes: p.variants.length };
  }), [products]);
  const pickedGroup = groups.find((g) => g.id === form.product_id) ?? null;
  const saleNum = Number(form.sale_price);
  const priceOk = !!pickedGroup && saleNum > 0 && saleNum < pickedGroup.price;
  const computedPercent = priceOk && pickedGroup ? Math.round((1 - saleNum / pickedGroup.price) * 100) : 0;

  async function load() {
    setErr("");
    try {
      const [o, p] = await Promise.all([
        adminRpc<Offer[]>("web_admin_offers", {}, session.token, ar),
        adminRpc<Product[]>("web_admin_products", { p_search: null, p_limit: 500 }, session.token, ar),
      ]);
      setOffers(Array.isArray(o) ? o : []);
      setProducts(Array.isArray(p) ? p : []);
    } catch (e: any) { setErr(e?.message || "error"); setOffers([]); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [session.token]);

  async function save() {
    // سعر البيع: العرض بينزل على المنتج كله (كل أنواعه) بنفس النسبة.
    if (form.mode === "price") {
      if (!form.product_id) { setErr(ar ? "اختار المنتج" : "Pick a product"); return; }
      if (!(saleNum > 0)) { setErr(ar ? "اكتب سعر البيع" : "Enter the sale price"); return; }
      if (!priceOk) { setErr(ar ? "سعر البيع لازم يكون أقل من سعر المنتج" : "Sale price must be below the product price"); return; }
      setBusy(true); setErr(""); setOk(false);
      try {
        await adminRpc("web_admin_offer_save_product", {
          p_product_id: form.product_id, p_sale_price: saleNum,
          p_starts_at: form.starts_at || null, p_ends_at: form.ends_at || null, p_is_active: true,
        }, session.token, ar);
        setOk(true); setForm({ ...form, product_id: "", sale_price: "" });
        await load();
      } catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
      return;
    }

    if (!form.product_id) { setErr(ar ? "اختار المنتج" : "Pick a product"); return; }
    setBusy(true); setErr(""); setOk(false);
    try {
      await adminRpc("web_admin_offer_save", {
        p_id: null, p_product_id: form.product_id, p_kind: form.kind, p_value: Number(form.value),
        p_starts_at: form.starts_at || null, p_ends_at: form.ends_at || null, p_is_active: true,
      }, session.token, ar);
      setOk(true); setForm({ ...form, product_id: "", value: "10" });
      await load();
    } catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  async function remove(row: OfferRow) {
    if (!confirm(ar ? "تحذف العرض؟" : "Delete this offer?")) return;
    setBusy(true); setErr("");
    try {
      for (const it of row.items) await adminRpc("web_admin_offer_delete", { p_id: it.id }, session.token, ar);
      await load();
    } catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  async function toggle(row: OfferRow) {
    setBusy(true); setErr("");
    try {
      for (const it of row.items) {
        await adminRpc("web_admin_offer_save", {
          p_id: it.id, p_product_id: it.product_id, p_kind: row.kind, p_value: row.value,
          p_starts_at: row.starts, p_ends_at: row.ends, p_is_active: !row.active,
        }, session.token, ar);
      }
      await load();
    } catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  const cut = (r: { kind: string; base: number; value: number }) => (r.kind === "percent" ? (r.base * r.value) / 100 : r.value);

  // صف لكل عرض: الصفوف اللي جاية من «سعر البيع» بتبقى صف في الجدول لكل نوع،
  // فبنجمعها هنا في سطر واحد (نفس المنتج + نفس المواعيد + نفس القيمة).
  const rows = useMemo<OfferRow[]>(() => {
    const map = new Map<string, OfferRow>();
    for (const o of offers ?? []) {
      const key = `${o.group_id ?? o.product_id}|${o.starts_at ?? ""}|${o.ends_at ?? ""}|${o.kind}|${o.value}`;
      const cur = map.get(key);
      if (cur) { cur.items.push({ id: o.id, product_id: o.product_id }); cur.variants += 1; cur.active = cur.active || o.is_active; }
      else map.set(key, {
        key, name: o.product_name, base: Number(o.base_price), kind: o.kind, value: Number(o.value),
        starts: o.starts_at, ends: o.ends_at, active: o.is_active, variants: 1,
        items: [{ id: o.id, product_id: o.product_id }],
      });
    }
    return [...map.values()];
  }, [offers]);

  return (
    <div className="max-w-4xl space-y-5">
      <div className="space-y-3 rounded-xl border p-5">
        <h2 className="text-sm font-black text-brand-700">{ar ? "عرض جديد" : "New offer"}</h2>
        <label className="block"><span className="text-xs font-bold">{ar ? "طريقة الخصم" : "Discount type"}</span>
          <select className="input mt-1 w-full" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value as "price" | "simple", product_id: "", value: "10", sale_price: "" })}>
            <option value="price">{ar ? "سعر البيع — السعر النهائي" : "Sale price — the final price"}</option>
            <option value="simple">{ar ? "نسبة أو مبلغ" : "Percent or amount"}</option>
          </select></label>
        <label className="block"><span className="text-xs font-bold">{ar ? "المنتج" : "Product"}</span>
          <select className="input mt-1 w-full" value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })}>
            <option value="">{ar ? "اختار منتج" : "Pick a product"}</option>
            {form.mode === "price"
              ? groups.map((g) => <option key={g.id} value={g.id}>{g.name} — {g.price}{g.sizes > 1 ? (ar ? ` (${g.sizes} أنواع)` : ` (${g.sizes} sizes)`) : ""}</option>)
              : flat.map((v) => <option key={v.id} value={v.id}>{v.label} — {v.price}</option>)}
          </select></label>
        {form.mode === "price" ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block"><span className="text-xs font-bold">{ar ? "سعر البيع" : "Sale price"}</span>
              <input className="input mt-1 w-full" dir="ltr" inputMode="decimal" value={form.sale_price} onChange={(e) => setForm({ ...form, sale_price: e.target.value.replace(/[^0-9.]/g, "") })} /></label>
            <div className="text-xs text-neutral-500 sm:col-span-2 sm:pt-6">
              {!pickedGroup
                ? (ar ? "اختار المنتج الأول، وبعدين اكتب السعر النهائي." : "Pick a product, then enter the final price.")
                : priceOk
                  ? (ar
                      ? `الخصم ${computedPercent}% — ${saleNum} ج.م بدل ${pickedGroup.price} ج.م، على كل أنواع المنتج.`
                      : `Discount ${computedPercent}% — ${saleNum} instead of ${pickedGroup.price}, on every size.`)
                  : (ar ? `سعر المنتج ${pickedGroup.price} ج.م — لازم تكتب أقل منه.` : `The product price is ${pickedGroup.price} — enter less than that.`)}
            </div>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block"><span className="text-xs font-bold">{ar ? "النوع" : "Type"}</span>
              <select className="input mt-1 w-full" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "percent" | "amount" })}>
                <option value="percent">{ar ? "نسبة %" : "Percent %"}</option>
                <option value="amount">{ar ? "مبلغ ثابت" : "Fixed amount"}</option>
              </select></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "القيمة" : "Value"}</span>
              <input className="input mt-1 w-full" dir="ltr" inputMode="decimal" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value.replace(/[^0-9.]/g, "") })} /></label>
            <div className="text-xs text-neutral-500 sm:pt-6">{ar ? "الأسعار بتتحسب من سعر القايمة." : "Computed from the list price."}</div>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="text-xs font-bold">{ar ? "من (اختياري)" : "From (optional)"}</span>
            <input type="date" className="input mt-1 w-full" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} /></label>
          <label className="block"><span className="text-xs font-bold">{ar ? "إلى (اختياري)" : "To (optional)"}</span>
            <input type="date" className="input mt-1 w-full" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} /></label>
        </div>
        <p className="text-xs text-neutral-500">
          {ar
            ? "لو حددت تاريخ نهاية، العرض بيظهر في شريحة «عرض الأسبوع» في الرئيسية بالعدّاد، وبيختفي لوحده لما يخلص."
            : "With an end date the offer also shows in the “deal of the week” slide with the countdown, and disappears by itself when it ends."}
        </p>
        {err && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{err}</p>}
        <div className="flex items-center gap-3">
          <button className="btn btn-primary" onClick={save} disabled={busy}><Plus size={16} />{busy ? "…" : (ar ? "إضافة العرض" : "Add offer")}</button>
          {ok && <span className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتضاف" : "Added"}</span>}
        </div>
      </div>

      {!offers ? <div className="py-10 text-center text-neutral-400"><Loader2 className="mx-auto animate-spin" /></div> : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-neutral-500">{ar ? "مفيش عروض شغّالة دلوقتي." : "No offers yet."}</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {rows.map((r) => (
            <li key={r.key} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{r.name}{r.variants > 1 ? <span className="ms-2 text-xs font-normal text-neutral-500">{ar ? `كل الأنواع (${r.variants})` : `all sizes (${r.variants})`}</span> : null}</p>
                <p className="text-xs text-neutral-500">
                  {ar ? "السعر" : "Price"} {r.base.toFixed(0)} → {Math.max(0, r.base - cut(r)).toFixed(0)}
                  {" · "}{r.kind === "percent" ? `${r.value}%` : `${r.value} ${ar ? "ج.م" : "EGP"}`}
                  {r.starts ? ` · ${ar ? "من" : "from"} ${String(r.starts).slice(0, 10)}` : ""}
                  {r.ends ? ` · ${ar ? "لحد" : "until"} ${String(r.ends).slice(0, 10)}` : ""}
                </p>
              </div>
              <button className={`rounded-full px-3 py-1 text-xs font-bold ${r.active ? "bg-green-100 text-green-800" : "bg-neutral-200 text-neutral-600"}`} onClick={() => toggle(r)} disabled={busy}>
                {r.active ? (ar ? "شغّال" : "Live") : (ar ? "متوقف" : "Paused")}
              </button>
              <button className="text-neutral-500 hover:text-red-700" onClick={() => remove(r)} disabled={busy}><Trash2 size={16} /></button>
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
    <AdminShell lang={lang} title={ar ? "العروض" : "Offers"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
