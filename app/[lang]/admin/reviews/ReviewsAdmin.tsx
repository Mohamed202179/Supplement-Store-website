"use client";
// آراء العملاء: المالك بيضيف الرأي بنفسه (الكلام، الاسم، المدينة، التقييم، المنتج، التاريخ)
// وبيظهر في قسم «آراء حقيقية» في الرئيسية وفي صفحة /reviews.
// التخزين في إعدادات الموقع (مفتاح ui_reviews_json) زي صور الماركات — مفيش جدول جديد
// ولا خطوة SQL. مفيش أي رأي بيتألف: لو القائمة فاضية القسم ما يظهرش خالص.
import { useEffect, useRef, useState } from "react";
import { Star, Trash2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { useAdminPreviewValues } from "@/components/AdminPreview";
import { adminRpc, type AdminSession } from "@/lib/admin";
import { Card, ErrorLine, Field, Loading, SavedLine, Select } from "@/components/AdminUI";
import { parseReviews, serializeReviews, REVIEWS_KEY, type SiteReview } from "@/lib/reviews";
import type { Lang } from "@/lib/types";
import { corruptJsonArray, CORRUPT_MSG } from "@/lib/corruptJson";

const today = () => new Date().toISOString().slice(0, 10);

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [list, setList] = useState<SiteReview[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, setReload] = useState(0);

  useAdminPreviewValues(list ? { [REVIEWS_KEY]: serializeReviews(list) } : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState<SiteReview>({ id: "", text: "", name: "", city: "", rating: 5, product: "", verified: false, date: today() });
  const formRef = useRef(form);
  formRef.current = form;

  useEffect(() => {
    let live = true;
    setList(null); setLoadFailed(false); setError("");
    adminRpc<Record<string, string>>("web_admin_settings", {}, session.token, ar)
      .then((v) => {
        if (!live) return;
        if (corruptJsonArray(v?.[REVIEWS_KEY] ?? v?.reviews)) { setLoadFailed(true); setError(ar ? CORRUPT_MSG.ar : CORRUPT_MSG.en); return; }
        setList(parseReviews(v?.[REVIEWS_KEY] ?? v?.reviews));
      })
      // فشل التحميل مش معناه «مفيش آراء»: لو فتحنا الشاشة فاضية، إضافة رأي
      // واحد هتحفظ القائمة كلها وتمسح المحفوظ الحقيقي. بنقفل الحفظ لحد ما
      // التحميل ينجح.
      .catch((e: any) => { if (live) { setLoadFailed(true); setError(e?.message || "error"); } });
    return () => { live = false; };
  }, [session.token, ar, reload]);

  async function save(next: SiteReview[]) {
    await adminRpc("web_admin_settings_save", { p_values: { [REVIEWS_KEY]: serializeReviews(next) } }, session.token, ar);
    setList(next);
    setSaved(true);
  }

  async function add() {
    if (busy) return;
    const row: SiteReview = {
      ...form,
      id: `r${Date.now()}`,
      text: form.text.trim(),
      name: form.name.trim(),
      city: form.city.trim(),
      product: form.product.trim(),
      date: form.date || today(),
    };
    if (!row.text || !row.name) { setError(ar ? "الرأي والاسم مطلوبين." : "The review text and the name are required."); return; }
    const snapAtSave = JSON.stringify(form);
    setBusy(true); setError(""); setSaved(false);
    try {
      await save([row, ...(list ?? [])]);
      // كتابة رأي تاني أثناء الحفظ ما تتمسحش بتصفير النموذج.
      if (JSON.stringify(formRef.current) === snapAtSave) {
        setForm({ id: "", text: "", name: "", city: "", rating: 5, product: "", verified: false, date: today() });
      } else {
        setSaved(false);
        setError(ar ? "الرأي اتضاف، وكتابتك الجديدة أثناء الحفظ فضلت زي ما هي وما اتمسحتش." : "The review was added, and what you typed during saving was kept.");
      }
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(false); }
  }

  async function remove(id: string) {
    if (busy) return;
    // الحذف بيتحفظ فورًا ومفيش تراجع: تأكيد زي حذف الكوبون/العرض.
    if (!confirm(ar ? "تحذف الرأي ده؟ هيختفي من الموقع على طول." : "Delete this review? It disappears from the site straight away.")) return;
    setBusy(true); setError(""); setSaved(false);
    try { await save((list ?? []).filter((r) => r.id !== id)); }
    catch (e: any) { setError(e?.message || "error"); }
    finally { setBusy(false); }
  }

  if (loadFailed) return (
    <Card title={ar ? "مش قادرين نحمّل الآراء" : "Could not load reviews"}>
      <p className="text-sm text-neutral-600">{ar ? "الحفظ مقفول دلوقتي عشان ما نمسحش الآراء المحفوظة. جرّب التحميل تاني." : "Saving is locked so the saved reviews are not overwritten. Try loading again."}</p>
      {error && <ErrorLine>{error}</ErrorLine>}
      <button type="button" className="btn btn-primary mt-3" onClick={() => setReload((n) => n + 1)}>{ar ? "حاول تاني" : "Try again"}</button>
    </Card>
  );
  if (list === null) return <Loading />;

  return (
    <div className="space-y-4">
      <Card
        title={ar ? "أضف رأي عميل" : "Add a customer review"}
        hint={ar ? "اكتب كلام العميل زي ما هو. مفيش أي رأي بيتكتب لوحده." : "Type the customer's own words. Nothing is written for you."}
      >
        <Field label={ar ? "الرأي" : "Review"} value={form.text} onChange={(v) => setForm({ ...form, text: v })} area placeholder={ar ? "كلام العميل…" : "The customer's words…"} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={ar ? "الاسم" : "Name"} value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder={ar ? "أحمد م." : "Ahmed M."} />
          <Field label={ar ? "المدينة" : "City"} value={form.city} onChange={(v) => setForm({ ...form, city: v })} placeholder={ar ? "القاهرة" : "Cairo"} />
          <Select
            label={ar ? "التقييم" : "Rating"}
            value={String(form.rating)}
            onChange={(v) => setForm({ ...form, rating: Number(v) })}
            options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} ${ar ? "من 5" : "of 5"}` }))}
          />
          <Field label={ar ? "التاريخ" : "Date"} type="date" dir="ltr" value={form.date} onChange={(v) => setForm({ ...form, date: v })} />
        </div>
        <Field label={ar ? "المنتج اللي اشتراه (اختياري)" : "Product bought (optional)"} value={form.product} onChange={(v) => setForm({ ...form, product: v })} placeholder={ar ? "كريا مونو 5000" : "Creatine Mono 5000"} />
        <label className="flex items-center gap-2 text-xs font-bold text-neutral-700">
          <input type="checkbox" className="h-4 w-4" checked={form.verified} onChange={(e) => setForm({ ...form, verified: e.target.checked })} />
          {ar ? "عملية شراء موثقة" : "Verified purchase"}
          <span className="font-normal text-neutral-500">{ar ? "(علّمها بس لو اتأكدت إنه اشترى فعلاً)" : "(tick only if the purchase is confirmed)"}</span>
        </label>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void add()}>
          <Star size={15} /> {busy ? "…" : (ar ? "أضف الرأي" : "Add review")}
        </button>
      </Card>

      <Card title={ar ? `الآراء (${list.length})` : `Reviews (${list.length})`} hint={ar ? "اللي بتشيله بيختفي من الموقع على طول." : "Anything you delete disappears from the site."}>
        {list.length === 0 ? (
          <p className="text-xs text-neutral-500">{ar ? "مفيش آراء لسه — القسم مش ظاهر في الموقع." : "No reviews yet — the section is not shown on the site."}</p>
        ) : (
          <div className="grid gap-2">
            {list.map((r) => (
              <div key={r.id} className="flex items-start gap-3 rounded-lg border border-neutral-200 p-2">
                <span className="shrink-0 pt-0.5 text-xs" style={{ color: "rgb(42,40,160)", letterSpacing: 2 }}>{"★".repeat(r.rating)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold">{r.name}{r.city ? ` · ${r.city}` : ""} <span className="font-normal text-neutral-400" dir="ltr">{r.date}</span></span>
                  <span className="mt-0.5 block truncate text-xs text-neutral-600">{r.text}</span>
                  {(r.product || r.verified) && (
                    <span className="mt-0.5 block text-[11px] text-neutral-500">
                      {r.product ? `${ar ? "اشترى" : "Bought"}: ${r.product}` : ""}{r.product && r.verified ? " · " : ""}{r.verified ? (ar ? "عملية شراء موثقة" : "Verified purchase") : ""}
                    </span>
                  )}
                </span>
                <button type="button" className="btn btn-outline shrink-0 py-1.5 text-xs" disabled={busy} onClick={() => void remove(r.id)}>
                  <Trash2 size={14} /> {ar ? "حذف" : "Delete"}
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {error && <ErrorLine>{error}</ErrorLine>}
      {saved && <SavedLine ar={ar} />}
    </div>
  );
}

export default function ReviewsAdmin({ lang }: { lang: Lang }) {
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "آراء العملاء" : "Customer reviews"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
