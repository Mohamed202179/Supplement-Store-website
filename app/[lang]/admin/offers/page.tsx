"use client";
// Offers: a reduction on one product, live between two dates.
// The site price becomes base price minus the best live offer; the POS catalog is untouched.
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, Check, Loader2, Plus, Trash2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, type AdminSession } from "@/lib/admin";
import { cairoDayEnd, cairoDayStart } from "@/lib/cairoDay";
import type { Lang } from "@/lib/types";

type Offer = { id: string; product_id: string; product_name: string; base_price: number; kind: "percent" | "amount"; value: number; starts_at: string | null; ends_at: string | null; is_active: boolean };
type Variant = { id: string; label: string; price: number };
type Product = { kind: string; id: string; name: string; variants: { id: string; label: string; price: number }[] };

// أرقام عربية بتتحول وهي بتتكتب بدل ما تتمسح وتبقى القيمة صفر.
const normDigits = (t: string) => t
  .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))
  .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
  .replace(/٫/g, ".");

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [form, setForm] = useState({ product_id: "", kind: "percent" as "percent" | "amount", value: "10", starts_at: "", ends_at: "" });
  const formRef = useRef(form);
  formRef.current = form;

  const flat = useMemo(() => products.flatMap((p) => p.variants.map((v) => ({ id: v.id, price: v.price, label: p.name + (v.label ? ` — ${v.label}` : "") }))), [products]);

  async function load(): Promise<boolean> {
    const [oRes, pRes] = await Promise.allSettled([
      adminRpc<Offer[]>("web_admin_offers", {}, session.token, ar),
      adminRpc<Product[]>("web_admin_products", { p_search: null, p_limit: 500 }, session.token, ar),
    ]);
    if (oRes.status === "fulfilled") { setOffers(Array.isArray(oRes.value) ? oRes.value : []); setLoadFailed(false); }
    else {
      // فشل تحميل العروض مش «مفيش عروض»: الإنشاء/التبديل/الحذف مقفولين.
      setErr(oRes.reason?.message || "error"); setLoadFailed(true);
    }
    if (pRes.status === "fulfilled") setProducts(Array.isArray(pRes.value) ? pRes.value : []);
    else if (oRes.status === "fulfilled") setErr(ar ? "قايمة المنتجات ما اتحمّلتش، فاختيار منتج لعرض جديد مش متاح دلوقتي." : "The product list did not load, so picking a product for a new offer is unavailable.");
    return oRes.status === "fulfilled";
  }
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [session.token]);

  async function save() {
    if (loadFailed) { setErr(ar ? "العروض ما اتحمّلتش، فالإضافة مقفولة لحد ما نقراها. حدّث الصفحة وحاول تاني." : "Offers did not load, so adding is locked until they do. Refresh and try again."); return; }
    if (!form.product_id) { setErr(ar ? "اختار المنتج" : "Pick a product"); return; }
    // تحقق شكلي قبل الإرسال: قيمة موجبة، نسبة ≤١٠٠، مبلغ لا يتجاوز
    // السعر، ونهاية مش قبل بداية. سياسة الخصم نفسها ما بتتغيرش.
    const value = Number(normDigits(form.value));
    const basePrice = Number(flat.find((v) => v.id === form.product_id)?.price);
    if (!Number.isFinite(value) || value <= 0) { setErr(ar ? "قيمة العرض لازم تكون رقم أكبر من صفر." : "The offer value must be a number above zero."); return; }
    if (form.kind === "percent" && value > 100) { setErr(ar ? "النسبة لازم تكون 100 أو أقل." : "The percentage must be 100 or less."); return; }
    if (form.kind === "amount" && Number.isFinite(basePrice) && value > basePrice) { setErr(ar ? "مبلغ الخصم أكبر من سعر المنتج." : "The discount amount is more than the product price."); return; }
    if (form.starts_at && form.ends_at && form.ends_at < form.starts_at) { setErr(ar ? "تاريخ النهاية قبل تاريخ البداية — راجع التواريخ." : "The end date is before the start date — check the dates."); return; }
    const snapAtSave = JSON.stringify(form);
    setBusy(true); setErr(""); setOk(false);
    try {
      await adminRpc("web_admin_offer_save", {
        p_id: null, p_product_id: form.product_id, p_kind: form.kind, p_value: value,
        p_starts_at: cairoDayStart(form.starts_at), p_ends_at: cairoDayEnd(form.ends_at), p_is_active: true,
      }, session.token, ar);
      if (JSON.stringify(formRef.current) === snapAtSave) { setOk(true); setForm({ ...form, product_id: "", value: "10" }); }
      else { setOk(false); setErr(ar ? "العرض اتضاف، وكتابتك الجديدة أثناء الحفظ فضلت زي ما هي وما اتمسحتش." : "The offer was added, and what you typed during saving was kept."); }
      if (!(await load())) setErr(ar ? "العرض اتضاف، بس إعادة تحميل القايمة فشلت — ما تضيفهوش تاني، حدّث الصفحة." : "The offer was added, but reloading the list failed — do not add it again, refresh the page.");
    } catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  async function remove(id: string) {
    if (loadFailed) return;
    if (!confirm(ar ? "تحذف العرض؟" : "Delete this offer?")) return;
    setBusy(true); setErr("");
    try { await adminRpc("web_admin_offer_delete", { p_id: id }, session.token, ar); await load(); }
    catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  async function toggle(o: Offer) {
    if (loadFailed) return;
    setBusy(true); setErr("");
    try {
      // إعادة قراءة قبل التبديل: القيمة والتواريخ من أحدث صف مش لقطة الشاشة.
      const fresh = await adminRpc<Offer[]>("web_admin_offers", {}, session.token, ar);
      const cur = (Array.isArray(fresh) ? fresh : []).find((x) => x.id === o.id);
      if (!cur) { setErr(ar ? "العرض ده ما بقاش موجود — حدّث الصفحة." : "That offer no longer exists — refresh the page."); await load(); return; }
      await adminRpc("web_admin_offer_save", {
        p_id: cur.id, p_product_id: cur.product_id, p_kind: cur.kind, p_value: Number(cur.value),
        p_starts_at: cur.starts_at, p_ends_at: cur.ends_at, p_is_active: !cur.is_active,
      }, session.token, ar);
      await load();
    } catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  const cut = (o: Offer) => (o.kind === "percent" ? (Number(o.base_price) * Number(o.value)) / 100 : Number(o.value));

  return (
    <div className="max-w-4xl space-y-5">
      <div className="space-y-3 rounded-xl border p-5">
        <h2 className="text-sm font-black text-brand-700">{ar ? "عرض جديد" : "New offer"}</h2>
        <label className="block"><span className="text-xs font-bold">{ar ? "المنتج" : "Product"}</span>
          <select className="input mt-1 w-full" value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })}>
            <option value="">{ar ? "اختار منتج" : "Pick a product"}</option>
            {flat.map((v) => <option key={v.id} value={v.id}>{v.label} — {v.price}</option>)}
          </select></label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block"><span className="text-xs font-bold">{ar ? "النوع" : "Type"}</span>
            <select className="input mt-1 w-full" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "percent" | "amount" })}>
              <option value="percent">{ar ? "نسبة %" : "Percent %"}</option>
              <option value="amount">{ar ? "مبلغ ثابت" : "Fixed amount"}</option>
            </select></label>
          <label className="block"><span className="text-xs font-bold">{ar ? "القيمة" : "Value"}</span>
            <input className="input mt-1 w-full" dir="ltr" inputMode="decimal" value={form.value} onChange={(e) => setForm({ ...form, value: normDigits(e.target.value).replace(/[^0-9.]/g, "") })} /></label>
          <div className="text-xs text-neutral-500 sm:pt-6">{ar ? "الأسعار بتتحسب من سعر القايمة." : "Computed from the list price."}</div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="text-xs font-bold">{ar ? "من (اختياري)" : "From (optional)"}</span>
            <input type="date" className="input mt-1 w-full" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} /></label>
          <label className="block"><span className="text-xs font-bold">{ar ? "إلى (اختياري)" : "To (optional)"}</span>
            <input type="date" className="input mt-1 w-full" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} /></label>
        </div>
        {err && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{err}</p>}
        <div className="flex items-center gap-3">
          <button className="btn btn-primary" onClick={save} disabled={busy || loadFailed}><Plus size={16} />{busy ? "…" : (ar ? "إضافة العرض" : "Add offer")}</button>
          {ok && <span className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتضاف" : "Added"}</span>}
        </div>
      </div>

      {loadFailed ? (
        <p className="rounded-xl border border-dashed border-red-300 p-8 text-center text-sm font-bold text-red-700">{ar ? "مش قادرين نحمّل العروض — الإضافة والتبديل والحذف مقفولين لحد ما تتحمّل." : "Could not load offers — adding, toggling and deleting are locked until they load."}</p>
      ) : !offers ? <div className="py-10 text-center text-neutral-400"><Loader2 className="mx-auto animate-spin" /></div> : offers.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-neutral-500">{ar ? "مفيش عروض شغّالة دلوقتي." : "No offers yet."}</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {offers.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{o.product_name}</p>
                <p className="text-xs text-neutral-500">
                  {ar ? "السعر" : "Price"} {Number(o.base_price).toFixed(0)} → {Math.max(0, Number(o.base_price) - cut(o)).toFixed(0)}
                  {" · "}{o.kind === "percent" ? `${o.value}%` : `${o.value} ${ar ? "ج.م" : "EGP"}`}
                  {o.ends_at ? ` · ${ar ? "لحد" : "until"} ${String(o.ends_at).slice(0, 10)}` : ""}
                </p>
              </div>
              <button className={`rounded-full px-3 py-1 text-xs font-bold ${o.is_active ? "bg-green-100 text-green-800" : "bg-neutral-200 text-neutral-600"}`} onClick={() => toggle(o)} disabled={busy || loadFailed}>
                {o.is_active ? (ar ? "شغّال" : "Live") : (ar ? "متوقف" : "Paused")}
              </button>
              <button className="text-neutral-500 hover:text-red-700" onClick={() => remove(o.id)} disabled={busy || loadFailed}><Trash2 size={16} /></button>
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
