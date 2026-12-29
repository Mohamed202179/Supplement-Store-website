"use client";
// Coupon codes: percent or fixed amount, optional minimum order and usage cap.
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, Check, Loader2, Plus, Trash2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, type AdminSession } from "@/lib/admin";
import { cairoDayEnd, cairoDayStart } from "@/lib/cairoDay";
import type { Lang } from "@/lib/types";

type Coupon = { code: string; kind: "percent" | "amount"; value: number; min_total: number; max_uses: number | null; used_count: number; starts_at: string | null; ends_at: string | null; is_active: boolean };

const EMPTY = { code: "", kind: "percent" as "percent" | "amount", value: "10", min_total: "0", max_uses: "", starts_at: "", ends_at: "" };

// أرقام عربية بتتحول وهي بتتكتب بدل ما تتمسح من الخانة.
const normDigits = (t: string) => t
  .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))
  .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
  .replace(/٫/g, ".");

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [rows, setRows] = useState<Coupon[] | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const formRef = useRef(form);
  formRef.current = form;

  async function load(): Promise<boolean> {
    try {
      const c = await adminRpc<Coupon[]>("web_admin_coupons", {}, session.token, ar);
      setRows(Array.isArray(c) ? c : []);
      setLoadFailed(false);
      return true;
    } catch (e: any) {
      // فشل التحميل مش «مفيش كوبونات»: الإنشاء/التبديل/الحذف مقفولين
      // لحد نجاح القراءة، عشان كود موجود ما يتكتبش فوقه من غير ما يبان.
      setErr(e?.message || "error"); setLoadFailed(true);
      return false;
    }
  }
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [session.token]);

  async function save() {
    if (loadFailed) { setErr(ar ? "الكوبونات ما اتحمّلتش، فالإضافة مقفولة لحد ما نقراها. حدّث الصفحة وحاول تاني." : "Coupons did not load, so adding is locked until they do. Refresh and try again."); return; }
    // تحقق واضح قبل الإرسال: كود فاضي أو قيمة غلط ما توصلش لقاعدة البيانات أصلًا.
    // دلالة التواريخ وسياسة استبدال كود موجود قرارات منفصلة ما اتلمستش هنا.
    const code = form.code.trim();
    const value = Number(normDigits(form.value));
    const minTotal = form.min_total.trim() === "" ? 0 : Number(normDigits(form.min_total));
    const maxUses = form.max_uses.trim() === "" ? null : Number(normDigits(form.max_uses));
    const bad = (arMsg: string, enMsg: string) => { setErr(ar ? arMsg : enMsg); setOk(false); };
    if (!code) return bad("اكتب كود الكوبون الأول.", "Type the coupon code first.");
    if (code.length > 40) return bad("كود الكوبون أطول من ٤٠ حرف، وطلب الشراء هيرفضه. قصّره.", "The coupon code is longer than 40 characters and checkout will refuse it. Shorten it.");
    if (!Number.isFinite(value) || value <= 0) return bad("قيمة الكوبون لازم تكون رقم أكبر من صفر.", "The coupon value must be a number above zero.");
    if (form.kind === "percent" && value > 100) return bad("النسبة لازم تكون 100 أو أقل.", "The percentage must be 100 or less.");
    if (!Number.isFinite(minTotal) || minTotal < 0) return bad("أقل مبلغ للطلب لازم يكون صفر أو أكتر.", "The minimum order must be zero or more.");
    if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses <= 0)) return bad("أقصى عدد استخدامات لازم يكون رقم صحيح أكبر من صفر، أو سيبه فاضي من غير حد.", "Max uses must be a whole number above zero, or leave it empty for unlimited.");
    if (form.starts_at && form.ends_at && form.ends_at < form.starts_at) return bad("تاريخ النهاية قبل تاريخ البداية — راجع التواريخ.", "The end date is before the start date — check the dates.");
    const snapAtSave = JSON.stringify(form);
    setBusy(true); setErr(""); setOk(false);
    try {
      await adminRpc("web_admin_coupon_save", {
        p_code: code, p_kind: form.kind, p_value: value,
        p_min_total: minTotal,
        p_max_uses: maxUses,
        p_starts_at: cairoDayStart(form.starts_at), p_ends_at: cairoDayEnd(form.ends_at),
        p_is_active: true, p_original_code: null,
      }, session.token, ar);
      if (JSON.stringify(formRef.current) === snapAtSave) { setOk(true); setForm(EMPTY); }
      else { setOk(false); setErr(ar ? "الكوبون اتضاف، وكتابتك الجديدة أثناء الحفظ فضلت زي ما هي وما اتمسحتش." : "The coupon was added, and what you typed during saving was kept."); }
      if (!(await load())) setErr(ar ? "الكوبون اتضاف، بس إعادة تحميل القايمة فشلت — ما تضيفهوش تاني، حدّث الصفحة." : "The coupon was added, but reloading the list failed — do not add it again, refresh the page.");
    } catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  async function remove(code: string) {
    if (loadFailed) return;
    if (!confirm(ar ? `تحذف الكوبون ${code}؟` : `Delete coupon ${code}?`)) return;
    setBusy(true); setErr("");
    try { await adminRpc("web_admin_coupon_delete", { p_code: code }, session.token, ar); await load(); }
    catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  async function toggle(c: Coupon) {
    if (loadFailed) return;
    setBusy(true); setErr("");
    try {
      // إعادة قراءة قبل التبديل: القيم والحد والتواريخ من أحدث صف،
      // مش لقطة الشاشة، فتعديل من تبويب تاني ما يرجعش لقيم قديمة.
      const fresh = await adminRpc<Coupon[]>("web_admin_coupons", {}, session.token, ar);
      const cur = (Array.isArray(fresh) ? fresh : []).find((x) => x.code === c.code);
      if (!cur) { setErr(ar ? "الكوبون ده ما بقاش موجود — حدّث الصفحة." : "That coupon no longer exists — refresh the page."); await load(); return; }
      await adminRpc("web_admin_coupon_save", {
        p_code: cur.code, p_kind: cur.kind, p_value: Number(cur.value), p_min_total: Number(cur.min_total),
        p_max_uses: cur.max_uses, p_starts_at: cur.starts_at, p_ends_at: cur.ends_at,
        p_is_active: !cur.is_active, p_original_code: cur.code,
      }, session.token, ar);
      await load();
    } catch (e: any) { setErr(e?.message || "error"); } finally { setBusy(false); }
  }

  return (
    <div className="max-w-4xl space-y-5">
      <div className="space-y-3 rounded-xl border p-5">
        <h2 className="text-sm font-black text-brand-700">{ar ? "كوبون جديد" : "New coupon"}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="text-xs font-bold">{ar ? "الكود" : "Code"}</span>
            <input className="input mt-1 w-full uppercase" dir="ltr" maxLength={40} value={form.code} placeholder="SAVE10"
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 40) })} /></label>
          <label className="block"><span className="text-xs font-bold">{ar ? "النوع" : "Type"}</span>
            <select className="input mt-1 w-full" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "percent" | "amount" })}>
              <option value="percent">{ar ? "نسبة %" : "Percent %"}</option>
              <option value="amount">{ar ? "مبلغ ثابت" : "Fixed amount"}</option>
            </select></label>
          <label className="block"><span className="text-xs font-bold">{ar ? "القيمة" : "Value"}</span>
            <input className="input mt-1 w-full" dir="ltr" inputMode="decimal" value={form.value} onChange={(e) => { setOk(false); setForm({ ...form, value: normDigits(e.target.value).replace(/[^0-9.]/g, "") }); }} /></label>
          <label className="block"><span className="text-xs font-bold">{ar ? "أقل مبلغ للطلب" : "Minimum order"}</span>
            <input className="input mt-1 w-full" dir="ltr" inputMode="decimal" value={form.min_total} onChange={(e) => { setOk(false); setForm({ ...form, min_total: normDigits(e.target.value).replace(/[^0-9.]/g, "") }); }} /></label>
          <label className="block"><span className="text-xs font-bold">{ar ? "أقصى عدد استخدامات" : "Max uses"}</span>
            <input className="input mt-1 w-full" dir="ltr" inputMode="numeric" placeholder={ar ? "من غير حد" : "unlimited"} value={form.max_uses}
              onChange={(e) => { setOk(false); setForm({ ...form, max_uses: normDigits(e.target.value).replace(/[^0-9]/g, "") }); }} /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="text-xs font-bold">{ar ? "من" : "From"}</span>
              <input type="date" className="input mt-1 w-full" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} /></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "إلى" : "To"}</span>
              <input type="date" className="input mt-1 w-full" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} /></label>
          </div>
        </div>
        {err && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{err}</p>}
        <div className="flex items-center gap-3">
          <button className="btn btn-primary" onClick={save} disabled={busy || loadFailed}><Plus size={16} />{busy ? "…" : (ar ? "إضافة الكوبون" : "Add coupon")}</button>
          {ok && <span className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتضاف" : "Added"}</span>}
        </div>
      </div>

      {loadFailed ? (
        <p className="rounded-xl border border-dashed border-red-300 p-8 text-center text-sm font-bold text-red-700">{ar ? "مش قادرين نحمّل الكوبونات — الإضافة والتبديل والحذف مقفولين لحد ما تتحمّل." : "Could not load coupons — adding, toggling and deleting are locked until they load."}</p>
      ) : !rows ? <div className="py-10 text-center text-neutral-400"><Loader2 className="mx-auto animate-spin" /></div> : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-neutral-500">{ar ? "مفيش كوبونات." : "No coupons yet."}</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {rows.map((c) => (
            <li key={c.code} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-sm font-bold" dir="ltr">{c.code}</p>
                <p className="text-xs text-neutral-500">
                  {c.kind === "percent" ? `${c.value}%` : `${c.value} ${ar ? "ج.م" : "EGP"}`}
                  {" · "}{ar ? "أقل طلب" : "min"} {Number(c.min_total).toFixed(0)}
                  {" · "}{ar ? "استُخدم" : "used"} {c.used_count}{c.max_uses ? `/${c.max_uses}` : ""}
                  {c.ends_at ? ` · ${ar ? "لحد" : "until"} ${String(c.ends_at).slice(0, 10)}` : ""}
                </p>
              </div>
              <button className={`rounded-full px-3 py-1 text-xs font-bold ${c.is_active ? "bg-green-100 text-green-800" : "bg-neutral-200 text-neutral-600"}`} onClick={() => toggle(c)} disabled={busy || loadFailed}>
                {c.is_active ? (ar ? "شغّال" : "Live") : (ar ? "متوقف" : "Paused")}
              </button>
              <button className="text-neutral-500 hover:text-red-700" onClick={() => remove(c.code)} disabled={busy || loadFailed}><Trash2 size={16} /></button>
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
    <AdminShell lang={lang} title={ar ? "الكوبونات" : "Coupons"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
