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

type Offer = { id: string; product_id: string; product_name: string; base_price: number; kind: "percent" | "amount"; value: number; starts_at: string | null; ends_at: string | null; is_active: boolean; show_in_banner?: boolean; group_id?: string; variant_label?: string | null };
type Variant = { id: string; label: string; price: number };
type Product = { kind: string; id: string; name: string; variants: { id: string; label: string; price: number }[] };

// صف واحد في الشاشة = عرض واحد على منتج واحد، حتى لو الجدول فيه صف لكل نوع.
type OfferRow = {
  key: string; name: string; base: number; kind: "percent" | "amount"; value: number;
  starts: string | null; ends: string | null; active: boolean; inBanner: boolean; variants: number;
  items: { id: string; product_id: string }[];
};

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [form, setForm] = useState({ mode: "price" as "price" | "simple", product_id: "", kind: "percent" as "percent" | "amount", value: "10", sale_price: "", starts_at: "", ends_at: "", days: "7", banner: true });
  const [search, setSearch] = useState("");
  const [needsSql, setNeedsSql] = useState(false);
  // مدة كل عرض في القائمة (بالأيام) — مفتاحها صف العرض.
  const [dur, setDur] = useState<Record<string, string>>({});
  // آخر الأسبوع بتوقيت القاهرة (السبت ٠٠:٠٠) — للعرض في الشاشة بس.
  // القرار النهائي في القاعدة (daily_dose.week_end)، عشان توقيت القاهرة والصيفي يتحسبوا مرة واحدة.
  const weekEndDay = (() => {
    try {
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      const d = new Date(today + "T00:00:00Z");
      const dow = d.getUTCDay(); // ٦ = السبت
      const add = dow === 6 ? 7 : 6 - dow;
      return new Date(d.getTime() + add * 86400000).toISOString().slice(0, 10);
    } catch { return ""; }
  })();

  const flat = useMemo(() => products.flatMap((p) => p.variants.map((v) => ({ id: v.id, price: v.price, label: p.name + (v.label ? ` — ${v.label}` : "") }))), [products]);
  // المنتج كوحدة (بأنواعه) — للعرض بسعر البيع.
  const groups = useMemo(() => products.map((p) => {
    const prices = p.variants.map((v) => Number(v.price)).filter((n) => Number.isFinite(n) && n > 0);
    return { id: p.id, name: p.name, price: prices.length ? Math.min(...prices) : 0, sizes: p.variants.length };
  }), [products]);
  // بحث في اختيار المنتج بدل قايمة طويلة: بيدوّر بالاسم (عربي/إنجليزي) ويظهر أول ٨ نتايج.
  const q = search.trim().toLowerCase();
  const searchHits = useMemo(() => {
    const src = form.mode === "price"
      ? groups.map((g) => ({ id: g.id, label: g.name, price: g.price }))
      : flat.map((v) => ({ id: v.id, label: v.label, price: Number(v.price) }));
    const hit = q ? src.filter((x) => x.label.toLowerCase().includes(q)) : src;
    return hit.slice(0, 8);
  }, [q, form.mode, groups, flat]);
  const pickedLabel = (() => {
    if (!form.product_id) return "";
    const all = form.mode === "price" ? groups.map((g) => ({ id: g.id, label: g.name })) : flat.map((v) => ({ id: v.id, label: v.label }));
    return all.find((x) => x.id === form.product_id)?.label ?? "";
  })();
  const pickedGroup = groups.find((g) => g.id === form.product_id) ?? null;
  // المدة بتتحول لتاريخ نهاية: من تاريخ البداية (أو النهاردة) + عدد الأيام.
  const endsFromDays = () => {
    const n = Number(form.days);
    if (!(n > 0)) return form.ends_at;
    const base = form.starts_at ? new Date(form.starts_at + "T00:00:00") : new Date();
    const d = new Date(base.getTime() + n * 86400000);
    return d.toISOString().slice(0, 10);
  };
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

  // حفظ العرض مع سويتش البانر. لو ملف sql/36 لسه ما اتشغّلش على القاعدة، بنحفظ
  // العرض من غير السويتش ونقول للمالك يشغّل الملف — بدل ما الحفظ كله يفشل.
  async function saveWithFlag(fn: string, args: Record<string, unknown>) {
    try {
      await adminRpc(fn, { ...args, p_show_in_banner: form.banner }, session.token, ar);
      setNeedsSql(false);
    } catch (e: any) {
      const msg = String(e?.message ?? "");
      if (/p_show_in_banner|does not exist|Could not find|schema cache|function .* not found/i.test(msg)) {
        await adminRpc(fn, args, session.token, ar);
        setNeedsSql(true);
      } else throw e;
    }
  }

  async function save() {
    // سعر البيع: العرض بينزل على المنتج كله (كل أنواعه) بنفس النسبة.
    if (form.mode === "price") {
      if (!form.product_id) { setErr(ar ? "اختار المنتج" : "Pick a product"); return; }
      if (!(saleNum > 0)) { setErr(ar ? "اكتب سعر البيع" : "Enter the sale price"); return; }
      if (!priceOk) { setErr(ar ? "سعر البيع لازم يكون أقل من سعر المنتج" : "Sale price must be below the product price"); return; }
      const endAt = endsFromDays();
      setBusy(true); setErr(""); setOk(false);
      try {
        await saveWithFlag("web_admin_offer_save_product", {
          p_product_id: form.product_id, p_sale_price: saleNum,
          p_starts_at: form.starts_at || null, p_ends_at: endAt || null, p_is_active: true,
        });
        setOk(true); setForm({ ...form, product_id: "", sale_price: "" });
        await load();
      } catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
      return;
    }

    if (!form.product_id) { setErr(ar ? "اختار المنتج" : "Pick a product"); return; }
    const endAt = endsFromDays();
    setBusy(true); setErr(""); setOk(false);
    try {
      await saveWithFlag("web_admin_offer_save", {
        p_id: null, p_product_id: form.product_id, p_kind: form.kind, p_value: Number(form.value),
        p_starts_at: form.starts_at || null, p_ends_at: endAt || null, p_is_active: true,
      });
      setOk(true); setForm({ ...form, product_id: "", value: "10" });
      await load();
    } catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  // مدة العرض لصف في القائمة: بتحوّل الأيام لتاريخ نهاية، وبتسيب سويتش البانر
  // وباقي العرض زي ما هما. فاضي = من غير تاريخ نهاية (مفيش عدّاد).
  const dayStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  function endFromDays(row: OfferRow, days: string) {
    const n = Number(days);
    if (!(n > 0)) return null;
    const now = new Date();
    const today = dayStr(now);
    const start = row.starts ? String(row.starts).slice(0, 10) : "";
    const base = start && start > today ? start : today;
    return dayStr(new Date(new Date(base + "T00:00:00").getTime() + n * 86400000));
  }

  async function saveDuration(row: OfferRow) {
    const raw = (dur[row.key] ?? "").trim();
    setBusy(true); setErr(""); setOk(false);
    try {
      const ends = endFromDays(row, raw);
      for (const it of row.items) {
        const args = {
          p_id: it.id, p_product_id: it.product_id, p_kind: row.kind, p_value: row.value,
          p_starts_at: row.starts, p_ends_at: ends, p_is_active: row.active,
          p_show_in_banner: row.inBanner,
        };
        try { await adminRpc("web_admin_offer_save", args, session.token, ar); }
        catch (e: any) {
          const msg = String(e?.message ?? "");
          if (/p_show_in_banner|does not exist|Could not find|schema cache/i.test(msg)) {
            const { p_show_in_banner, ...rest } = args as any;
            await adminRpc("web_admin_offer_save", rest, session.token, ar);
            setNeedsSql(true);
          } else throw e;
        }
      }
      setDur((d) => ({ ...d, [row.key]: "" }));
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

  async function toggle(row: OfferRow, banner?: boolean) {
    setBusy(true); setErr("");
    try {
      for (const it of row.items) {
        const args = {
          p_id: it.id, p_product_id: it.product_id, p_kind: row.kind, p_value: row.value,
          p_starts_at: row.starts, p_ends_at: row.ends, p_is_active: row.active,
          p_show_in_banner: banner === undefined ? row.inBanner : banner,
        };
        try { await adminRpc("web_admin_offer_save", args, session.token, ar); }
        catch (e: any) {
          const msg = String(e?.message ?? "");
          if (/p_show_in_banner|does not exist|Could not find|schema cache/i.test(msg)) {
            const { p_show_in_banner, ...rest } = args as any;
            await adminRpc("web_admin_offer_save", rest, session.token, ar);
            setNeedsSql(true);
          } else throw e;
        }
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
      if (cur) { cur.items.push({ id: o.id, product_id: o.product_id }); cur.variants += 1; cur.active = cur.active || o.is_active; cur.inBanner = cur.inBanner || !!o.show_in_banner; }
      else map.set(key, {
        key, name: o.product_name, base: Number(o.base_price), kind: o.kind, value: Number(o.value),
        starts: o.starts_at, ends: o.ends_at, active: o.is_active, inBanner: !!o.show_in_banner, variants: 1,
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
        <div className="block"><span className="text-xs font-bold">{ar ? "المنتج" : "Product"}</span>
          {form.product_id ? (
            <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
              <b className="truncate">{pickedLabel}</b>
              <button type="button" className="text-xs text-neutral-500 underline" onClick={() => { setForm({ ...form, product_id: "" }); setSearch(""); }}>
                {ar ? "تغيير" : "Change"}
              </button>
            </div>
          ) : (
            <>
              <input className="input mt-1 w-full" placeholder={ar ? "دوّر على اسم المنتج…" : "Search a product…"} value={search} onChange={(e) => setSearch(e.target.value)} />
              <div className="mt-1 max-h-56 overflow-auto rounded-lg border">
                {searchHits.length === 0 ? (
                  <p className="p-3 text-xs text-neutral-500">{ar ? "مفيش منتج بالاسم ده." : "No product matches."}</p>
                ) : searchHits.map((h) => (
                  <button key={h.id} type="button" className="flex w-full items-center justify-between gap-2 border-b px-3 py-2 text-start text-sm last:border-0 hover:bg-neutral-50"
                    onClick={() => { setForm({ ...form, product_id: h.id }); setSearch(""); }}>
                    <span className="truncate">{h.label}</span>
                    <b className="shrink-0 text-xs text-neutral-500">{h.price}</b>
                  </button>
                ))}
              </div>
            </>
          )}</div>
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
          <label className="block"><span className="text-xs font-bold">{ar ? "مدة أقصر (أيام) — اختياري" : "Shorter duration (days) — optional"}</span>
            <input className="input mt-1 w-full" dir="ltr" inputMode="numeric" placeholder={ar ? "لآخر الأسبوع" : "until week end"} value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value.replace(/[^0-9]/g, "") })} />
            <span className="mt-1 block text-[11px] text-neutral-500">
              {ar
                ? `كل عرض بيخلص آخر الأسبوع — السبت ${weekEndDay} الساعة ٠٠:٠٠. اكتب أيام أقل لو عايزه يخلص قبل كده.`
                : `Every offer ends at the end of the week — Saturday ${weekEndDay} at 00:00. Enter fewer days to end it earlier.`}
            </span></label>
          <label className="flex items-center gap-2 pt-6 text-sm">
            <input type="checkbox" checked={form.banner} onChange={(e) => setForm({ ...form, banner: e.target.checked })} />
            <span>{ar ? "يظهر في شريحة «عرض الأسبوع»" : "Show in the deal slide"}</span>
          </label>
        </div>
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
        {needsSql && <p className="text-xs font-bold text-amber-700">{ar ? "العرض اتحفظ، بس سويتش البانر محتاج تشغيل sql/36_web_offer_banner_flag.sql على القاعدة." : "Saved, but the banner switch needs sql/36_web_offer_banner_flag.sql on the database."}</p>}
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
              <div className="flex items-center gap-1" title={ar ? "أيام أقل لو عايز العرض يخلص قبل آخر الأسبوع — فاضي يعني لآخر الأسبوع" : "Fewer days to end it before the week ends — empty means end of the week"}>
                <input className="input w-16 px-2 py-1 text-xs" dir="ltr" inputMode="numeric" placeholder={ar ? "أيام" : "days"}
                  value={dur[r.key] ?? ""}
                  onChange={(e) => setDur((d) => ({ ...d, [r.key]: e.target.value.replace(/[^0-9]/g, "") }))}
                  onKeyDown={(e) => { if (e.key === "Enter") saveDuration(r); }} />
                <button className="rounded-full bg-neutral-100 px-2 py-1 text-xs font-bold text-neutral-700" onClick={() => saveDuration(r)} disabled={busy} title={ar ? "حفظ المدة" : "Save duration"}>
                  <Check size={14} />
                </button>
              </div>
              <button className={`rounded-full px-3 py-1 text-xs font-bold ${r.inBanner ? "bg-brand-100 text-brand-700" : "bg-neutral-100 text-neutral-500"}`} onClick={() => toggle(r, !r.inBanner)} disabled={busy} title={ar ? "ظهور في شريحة عرض الأسبوع" : "Show in the deal slide"}>
                {r.inBanner ? (ar ? "في البانر" : "In banner") : (ar ? "مش في البانر" : "Not in banner")}
              </button>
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
