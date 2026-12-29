"use client";
// The three fixed pages: about, returns and exchange, terms.
// He edits the text here; the site renders it as paragraphs (a blank line starts a new one).
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { Banner } from "@/components/AdminUI";
import { PAGE_DEFAULTS } from "@/lib/pageDefaults";
import { adminRpc, dbNotReadyMessage, isMissingFn, type AdminSession } from "@/lib/admin";
import { useAdminPreviewValues } from "@/components/AdminPreview";
import { retokenizeShipping, type ShippingNumbers } from "@/lib/shipping";
import type { Lang } from "@/lib/types";

type PageRow = { slug: "about" | "returns" | "terms" | "shipping" | "faq" | "contact"; title_ar: string; title_en: string; body_ar: string; body_en: string };

const LABEL: Record<PageRow["slug"], { ar: string; en: string }> = {
  about: { ar: "من نحن", en: "About us" },
  returns: { ar: "الاسترجاع والاستبدال", en: "Returns & exchange" },
  terms: { ar: "الشروط والأحكام", en: "Terms & conditions" },
  shipping: { ar: "الشحن والتوصيل", en: "Shipping & delivery" },
  faq: { ar: "الأسئلة الشائعة", en: "FAQ" },
  contact: { ar: "تواصل معنا", en: "Contact" },
};

const SLUGS: PageRow["slug"][] = ["about", "returns", "terms", "shipping", "faq", "contact"];


function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [rows, setRows] = useState<PageRow[] | null>(null);
  // بنبدأ بصفحة ليها نص افتراضي، عشان الشاشة متفتحش على خانة فاضية قبل تشغيل الـ SQL.
  const [slug, setSlug] = useState<PageRow["slug"]>("shipping");
  const [busy, setBusy] = useState(false);
  const rowsRef = useRef<PageRow[] | null>(null);
  rowsRef.current = rows;
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [offline, setOffline] = useState(false);
  const [retry, setRetry] = useState(0);
  // إعادة محاولة أرقام الشحن لوحدها: إعادة تحميل الصفحات معاها كانت
  // بتمسح تعديلات نص غير محفوظة اتكتبت أثناء ما الحفظ مقفول.
  const [shipRetry, setShipRetry] = useState(0);
  const [missing, setMissing] = useState(false);
  // أرقام الشحن من الإعدادات، عشان نص الصفحة يتخزن برموزه مش برقم متجمّد.
  const [ship, setShip] = useState<ShippingNumbers>({ shippingFlat: 0, freeFrom: 0 });
  // حالة أرقام الشحن: الحفظ قبل وصولها/عند فشلها كان بيجمّد الرقم جوه
  // النص بدل الرمز الحي {free}/{flat} (continue11).
  const [shipState, setShipState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let live = true;
    // القفل بيفضل شغال طول إعادة المحاولة لحد نجاح القراءة.
    adminRpc<PageRow[]>("web_admin_pages", {}, session.token, ar)
      .then((v) => { if (live) { setOffline(false); setMissing(false); setError(""); setRows(Array.isArray(v) ? v : []); } })
      .catch((e) => {
        if (!live) return;
        // مفيش بيانات من السيرفر: بنعرض النصوص الافتراضية عشان الشاشة تفضل شغالة.
        setRows(SLUGS.map((s) => ({
          slug: s,
          title_ar: PAGE_DEFAULTS[s]?.title.ar ?? "",
          title_en: PAGE_DEFAULTS[s]?.title.en ?? "",
          body_ar: PAGE_DEFAULTS[s]?.body.ar ?? "",
          body_en: PAGE_DEFAULTS[s]?.body.en ?? "",
        })));
        setOffline(true);
        setMissing(isMissingFn(e));
        if (!isMissingFn(e)) setError(e?.message || "error");
      });
    return () => { live = false; };
  }, [session.token, ar, retry]);

  useEffect(() => {
    let live = true;
    setShipState("loading");
    adminRpc<Record<string, string>>("web_admin_settings", {}, session.token, ar)
      .then((m) => {
        if (!live) return;
        const toNum = (v: string | undefined) => {
          const raw = String(v ?? "").trim();
          const n = Number(raw.replace(/[^\d.]/g, ""));
          return raw !== "" && Number.isFinite(n) ? n : 0;
        };
        setShip({ shippingFlat: toNum(m?.shipping_flat), freeFrom: toNum(m?.free_shipping_from) });
        setShipState("ready");
      })
      .catch(() => { if (live) setShipState("failed"); });
    return () => { live = false; };
  }, [session.token, ar, shipRetry]);

  // صفحة ملهاش صف محفوظ: الحقول بتتفتح بالنص الافتراضي والحفظ بينشئ الصف،
  // بدل رسالة «أول ما تحفظها هتظهر» من غير أي حقل أو زرار.
  const fallbackRow = (s: PageRow["slug"]): PageRow => ({
    slug: s,
    title_ar: PAGE_DEFAULTS[s]?.title.ar ?? "",
    title_en: PAGE_DEFAULTS[s]?.title.en ?? "",
    body_ar: PAGE_DEFAULTS[s]?.body.ar ?? "",
    body_en: PAGE_DEFAULTS[s]?.body.en ?? "",
  });
  const found = rows?.find((r) => r.slug === slug);
  const current = rows ? (found ?? fallbackRow(slug)) : undefined;

  // معاينة: الصفحة اللي بيتعدّلها دلوقتي بالقيم اللي في الشاشة قبل الحفظ.
  useAdminPreviewValues(
    rows && current
      ? {
          __pages: JSON.stringify(
            Object.fromEntries((found ? rows : [...rows, current]).map((r) => [r.slug, {
              title_ar: r.title_ar, title_en: r.title_en,
              body_ar: retokenizeShipping(r.body_ar, ship), body_en: retokenizeShipping(r.body_en, ship),
            }])),
          ),
          __path: `/${slug}`,
        }
      : null,
  );

  function edit(patch: Partial<PageRow>) {
    setSaved(false);
    setRows((rs) => {
      const list = rs || [];
      if (list.some((r) => r.slug === slug)) return list.map((r) => (r.slug === slug ? { ...r, ...patch } : r));
      return [...list, { ...(current ?? fallbackRow(slug)), ...patch }];
    });
  }

  async function save() {
    if (!current || offline || shipState !== "ready") return;
    const snapAtSave = JSON.stringify(current);
    setBusy(true); setError("");
    try {
      await adminRpc("web_admin_page_save", {
        p_slug: current.slug, p_title_ar: current.title_ar, p_title_en: current.title_en,
        p_body_ar: retokenizeShipping(current.body_ar, ship),
        p_body_en: retokenizeShipping(current.body_en, ship),
      }, session.token, ar);
      // أول حفظ لصفحة بلا صف محفوظ: غياب الصف محليًا مش تعديل أثناء
      // الحفظ — بنضيف لقطة الحفظ محليًا ونقارن بيها.
      let nowRow = (rowsRef.current || []).find((r) => r.slug === current.slug) ?? null;
      if (!nowRow) {
        nowRow = current;
        setRows((rs) => [...(rs || []), current]);
      }
      if (JSON.stringify(nowRow) !== snapAtSave) { setSaved(false); setError(ar ? "اتحفظ اللي كان مكتوب وقت ما دوست حفظ، بس فيه تعديلات اتعملت أثناء الحفظ ولسه ما اتحفظتش — دوس حفظ تاني." : "What was on screen when you pressed Save was saved, but edits made during saving are not saved yet — press Save again."); }
      else setSaved(true);
    } catch (e: any) { setError(e?.message || "error"); } finally { setBusy(false); }
  }

  if (!rows) {
    return <div className="py-16 text-center text-neutral-400">{error ? <span className="text-red-700">{error}</span> : <Loader2 className="mx-auto animate-spin" />}</div>;
  }

  return (
    <div className="max-w-3xl space-y-4">
      {offline && (
        <Banner>
          {missing
            ? dbNotReadyMessage(ar)
            : error
              ? error
              : (ar
                ? "الصفحات مش محمّلة من قاعدة البيانات دلوقتي، ودي النصوص الافتراضية."
                : "Pages are not loaded from the database right now; these are the built-in texts.")}
          {ar ? " التعديل والحفظ مقفولين عشان النص المحفوظ ما يتمسحش. " : " Editing and saving are locked so saved text is not overwritten. "}
          <button type="button" className="font-bold underline" onClick={() => setRetry((n) => n + 1)}>{ar ? "حاول تاني" : "Try again"}</button>
        </Banner>
      )}
      <div className="flex flex-wrap gap-2">
        {SLUGS.map((s) => (
          <button key={s} onClick={() => { setSlug(s); setSaved(false); }}
            className={`rounded-lg px-3 py-1.5 text-sm font-bold ${slug === s ? "bg-brand-600 text-white" : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"}`}>
            {ar ? LABEL[s].ar : LABEL[s].en}
          </button>
        ))}
      </div>

      {current ? (
        <div className="space-y-4 rounded-xl border p-5">
          {!found && (
            <p className="rounded-lg bg-neutral-50 p-3 text-xs text-neutral-600">
              {ar ? "الصفحة دي لسه ملهاش نص محفوظ — اللي تحت هو النص الافتراضي. عدّله ودوس «حفظ» وهيتنشئ ويظهر على الموقع." : "This page has no saved text yet — below is the built-in text. Edit it and press Save to create it on the site."}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="text-xs font-bold">{ar ? "العنوان — عربي" : "Title — Arabic"}</span>
              <input className="input mt-1 w-full" value={current.title_ar} disabled={offline} onChange={(e) => edit({ title_ar: e.target.value })} /></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "العنوان — إنجليزي" : "Title — English"}</span>
              <input className="input mt-1 w-full" value={current.title_en} disabled={offline} onChange={(e) => edit({ title_en: e.target.value })} /></label>
          </div>
          <label className="block"><span className="text-xs font-bold">{ar ? "النص — عربي" : "Text — Arabic"}</span>
            <textarea className="input mt-1 min-h-[220px] w-full leading-7" value={current.body_ar} disabled={offline} onChange={(e) => edit({ body_ar: e.target.value })} /></label>
          <label className="block"><span className="text-xs font-bold">{ar ? "النص — إنجليزي" : "Text — English"}</span>
            <textarea className="input mt-1 min-h-[180px] w-full leading-7" dir="ltr" value={current.body_en} disabled={offline} onChange={(e) => edit({ body_en: e.target.value })} /></label>
          <p className="text-xs leading-6 text-neutral-500">
            {ar
              ? "سيب سطر فاضي بين كل فقرة والتانية. عنوان فرعي: ابدأ السطر بـ ## . ليستة: ابدأ كل سطر بـ - . في صفحة الأسئلة، كل عنوان ## بيبقى سؤال في صندوق بيتفتح، واللي بعده الإجابة. أرقام الشحن: اكتب {free} لحد الشحن المجاني و{flat} لسعر الشحن، والموقع بيحط الرقم اللي في «إعدادات المتجر» بدالهم."
              : "Leave a blank line between paragraphs. Sub-heading: start the line with ## . List: start each line with - . On the FAQ page every ## line becomes a question in a collapsible box and what follows is the answer. Shipping numbers: write {free} for the free-shipping threshold and {flat} for the shipping price, and the site fills in the values from Store settings."}
          </p>
          {error && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{error}</p>}
          {shipState !== "ready" && (
            <p className="text-sm font-bold text-amber-700">
              {shipState === "loading"
                ? (ar ? "بنقرا أرقام الشحن من الإعدادات، الحفظ هيتفتح أول ما توصل عشان الرقم ما يتجمّدش في النص." : "Reading shipping numbers from settings — saving unlocks once they arrive so numbers are not frozen into the text.")
                : (ar ? "أرقام الشحن ما اتقرتش، الحفظ مقفول عشان الرقم ما يتجمّدش في النص." : "Shipping numbers could not be read — saving is locked so numbers are not frozen into the text.")}
              {shipState === "failed" && <button type="button" className="ms-2 font-bold underline" onClick={() => setShipRetry((n) => n + 1)}>{ar ? "حاول تاني" : "Try again"}</button>}
            </p>
          )}
          <div className="flex items-center gap-3">
            <button className="btn btn-primary" onClick={save} disabled={busy || offline || shipState !== "ready"}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
            {saved && <span className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتحفظ" : "Saved"}</span>}
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-neutral-500">
          {ar ? "الصفحة دي لسه ملهاش نص محفوظ. أول ما تحفظها من هنا هتظهر." : "This page has no saved text yet. Save it here and it appears."}
        </p>
      )}
    </div>
  );
}

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "صفحات الموقع" : "Site pages"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
