"use client";
// القوائم واللينكات: هيدر الموقع والفوتر. كل لينك له اسم عربي وإنجليزي وهدف
// (كل المنتجات / الأقسام كلها / قسم واحد / صفحة / لينك خارجي)، والترتيب بالسهمين.
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Plus } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, isMissingFn, type AdminSession } from "@/lib/admin";
import { useAdminPreviewValues } from "@/components/AdminPreview";
import { defaultLinks, LINKABLE_PAGES, safeHref, type LinkTargetType, type SiteLink } from "@/lib/links";
import { Banner, Card, ErrorLine, Field, Loading, RowTools, SavedLine, Select } from "@/components/AdminUI";
import type { Lang } from "@/lib/types";

type Cat = { slug: string; name: string };

const TYPES: { value: LinkTargetType; ar: string; en: string }[] = [
  { value: "all", ar: "كل المنتجات", en: "All products" },
  { value: "categories", ar: "الأقسام كلها (تلقائي)", en: "All categories (auto)" },
  { value: "category", ar: "قسم واحد", en: "One category" },
  { value: "page", ar: "صفحة من الموقع", en: "A site page" },
  { value: "url", ar: "لينك خارجي", en: "External link" },
];

const blank = (kind: "header" | "footer", grp: "main" | "shop" | "pages"): SiteLink => ({
  id: `new-${Math.random().toString(36).slice(2)}`, kind, grp, label_ar: "", label_en: "",
  target_type: "page", target: "about", category_limit: 5, sort: 0, visible: true,
});

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

function LinkList({
  ar, title, hint, rows, setRows, cats, kind, grp,
}: {
  ar: boolean; title: string; hint: string; rows: SiteLink[]; setRows: (v: SiteLink[]) => void;
  cats: Cat[]; kind: "header" | "footer"; grp: "main" | "shop" | "pages";
}) {
  const patch = (i: number, p: Partial<SiteLink>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return (
    <Card title={title} hint={hint}>
      {rows.length === 0 && <p className="text-sm text-neutral-500">{ar ? "مفيش لينكات هنا." : "No links here."}</p>}
      {rows.map((r, i) => {
        const auto = r.target_type === "all" || r.target_type === "categories";
        return (
          <div key={r.id} className="rounded-xl border bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-neutral-400">#{i + 1}</span>
              <label className="flex items-center gap-2 text-xs font-bold text-neutral-600">
                <input type="checkbox" checked={r.visible} onChange={(e) => patch(i, { visible: e.target.checked })} />
                {ar ? "ظاهر في الموقع" : "Visible"}
              </label>
              <RowTools
                ar={ar} index={i} count={rows.length}
                onUp={() => setRows(move(rows, i, i - 1))}
                onDown={() => setRows(move(rows, i, i + 1))}
                onDelete={() => setRows(rows.filter((_, j) => j !== i))}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label={ar ? "يودّي على" : "Goes to"}
                value={r.target_type}
                onChange={(v) => patch(i, { target_type: v as LinkTargetType, target: v === "category" ? (cats[0]?.slug ?? "") : v === "page" ? "about" : v === "url" ? "https://" : "" })}
                options={TYPES.map((t) => ({ value: t.value, label: ar ? t.ar : t.en }))}
              />
              {!auto && (
                <Field label={ar ? "الاسم بالعربي" : "Label — Arabic"} value={r.label_ar} onChange={(v) => patch(i, { label_ar: v })} />
              )}
              {r.target_type === "category" && (
                <Select
                  label={ar ? "القسم" : "Category"}
                  value={r.target}
                  onChange={(v) => patch(i, { target: v })}
                  options={cats.map((c) => ({ value: c.slug, label: c.name }))}
                />
              )}
              {r.target_type === "page" && (
                <Select
                  label={ar ? "الصفحة" : "Page"}
                  value={r.target}
                  onChange={(v) => patch(i, { target: v })}
                  options={LINKABLE_PAGES.map((p) => ({ value: p.slug, label: ar ? p.ar : p.en }))}
                />
              )}
              {r.target_type === "url" && (
                <Field label={ar ? "اللينك" : "URL"} dir="ltr" value={r.target} onChange={(v) => patch(i, { target: v })} placeholder="https://" />
              )}
              {r.target_type === "categories" && (
                <Field
                  label={ar ? "أول كام قسم؟" : "How many categories?"} type="number" dir="ltr"
                  value={String(r.category_limit > 0 ? r.category_limit : 5)}
                  onChange={(v) => patch(i, { category_limit: Math.max(1, Math.min(20, Number(v) || 1)) })}
                  hint={ar ? "الموقع بيجيب أول أقسام المتجر بالعدد ده، فأي قسم جديد بيظهر لوحده." : "The site lists the first N store categories, so a new category appears by itself."}
                />
              )}
              {!auto && (
                <Field label={ar ? "الاسم بالإنجليزي" : "Label — English"} dir="ltr" value={r.label_en} onChange={(v) => patch(i, { label_en: v })} />
              )}
              {auto && (
                <p className="self-end text-[11px] text-neutral-500">
                  {ar ? "الاسم هنا بيجي من المتجر نفسه، فمش محتاج تكتبه." : "The label comes from the store itself."}
                </p>
              )}
            </div>
          </div>
        );
      })}
      <button type="button" className="btn btn-outline py-2 text-xs" onClick={() => setRows([...rows, blank(kind, grp)])}>
        <Plus size={14} /> {ar ? "زوّد لينك" : "Add link"}
      </button>
    </Card>
  );
}

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [header, setHeader] = useState<SiteLink[]>([]);
  const [shop, setShop] = useState<SiteLink[]>([]);
  const [pages, setPages] = useState<SiteLink[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [ready, setReady] = useState(false);
  const [missing, setMissing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const linksRef = useRef({ header, shop, pages });
  linksRef.current = { header, shop, pages };

  useEffect(() => {
    let live = true;
    setReady(false); setLoadFailed(false); setError("");
    adminRpc<{ header?: SiteLink[]; footer?: SiteLink[]; categories?: Cat[] }>("web_admin_links", {}, session.token, ar)
      .then((v) => {
        if (!live) return;
        setHeader(v?.header ?? []);
        const f = v?.footer ?? [];
        setShop(f.filter((r) => r.grp !== "pages"));
        setPages(f.filter((r) => r.grp === "pages"));
        setCats(v?.categories ?? []);
        setReady(true);
      })
      .catch((e) => {
        if (!live) return;
        // لسه ملف الـ SQL ما اتشغّلش: بنعرض اللينكات الحالية الافتراضية، والحفظ بيقوله يشغّل الملف.
        // أي سبب تاني بيتعرض زي ما هو.
        setMissing(isMissingFn(e));
        // فشل تحميل عادي: الشاشة بتعرض الافتراضي للعرض بس، والحفظ مقفول
        // عشان ما يستبدلش لينكات المالك المحفوظة بالافتراضية.
        if (!isMissingFn(e)) { setLoadFailed(true); setError(e?.message || "error"); }
        setHeader(defaultLinks("header"));
        setShop(defaultLinks("footer").filter((r) => r.grp !== "pages"));
        setPages(defaultLinks("footer").filter((r) => r.grp === "pages"));
        setReady(true);
      });
    return () => { live = false; };
  }, [session.token, ar, reload]);

  // معاينة: نفس اللينكات اللي في الشاشة قبل الحفظ، بالشكل اللي الموقع بيرسمه.
  useAdminPreviewValues(
    ready
      ? {
          __links: JSON.stringify({
            header: header.map((r, i) => ({ ...r, id: r.id || `h${i}`, kind: "header", grp: r.grp || "main", sort: i + 1, visible: r.visible !== false })),
            footer: [...shop.map((r, i) => ({ ...r, id: r.id || `s${i}`, kind: "footer", grp: "shop" as const, sort: i + 1, visible: r.visible !== false })),
                     ...pages.map((r, i) => ({ ...r, id: r.id || `p${i}`, kind: "footer", grp: "pages" as const, sort: i + 1, visible: r.visible !== false }))],
          }),
          __path: "",
        }
      : null,
  );

  async function save() {
    if (loadFailed) return;
    // تحقق قبل أي حفظ: لينك خارجي ناقص/غير آمن كان بيتحفظ ويرجع
    // للرئيسية بصمت وقت العرض (safeHref)، ولينك قسم من غير قسم كان
    // بيختفي من الموقع. بنوقف ونسمّي المشكلة بدل حفظ صامت غلط.
    for (const r of [...header, ...shop, ...pages]) {
      if (r.target_type === "url") {
        const target = (r.target ?? "").trim();
        if (!target || target === "https://" || target === "http://" || safeHref(target) !== target) {
          setSaved(false);
          setError(ar ? `لينك «${r.label_ar || r.label_en || target || "خارجي"}» مش لينك كامل وآمن — اكتبه بصيغة https://… أو مسار داخلي يبدأ بـ / قبل الحفظ.` : `The link “${r.label_en || r.label_ar || target || "external"}” is not a complete safe link — write it as https://… or an internal path starting with / before saving.`);
          return;
        }
      }
      if (r.target_type === "category" && !(r.target ?? "").trim()) {
        setSaved(false);
        setError(ar ? "في لينك «قسم واحد» من غير قسم مختار — اختار القسم أو غيّر نوع اللينك قبل الحفظ." : "A “one category” link has no category chosen — pick the category or change the link type before saving.");
        return;
      }
    }
    const snapAtSave = JSON.stringify({ header, shop, pages });
    setBusy(true); setError(""); setSaved(false);
    // الحفظ خطوتين (هيدر ثم فوتر) ومش ذرّي: لو التانية وقعت بنقول إيه اتحفظ.
    let headerSaved = false;
    try {
      const strip = (r: SiteLink) => ({
        label_ar: r.label_ar, label_en: r.label_en, target_type: r.target_type, target: r.target,
        // اللي شايفه هو اللي بيتحفظ: صفر في السجل معناه الافتراضي 5 على الموقع.
        category_limit: r.target_type === "categories" ? Math.max(1, Math.min(20, r.category_limit > 0 ? r.category_limit : 5)) : r.category_limit,
        visible: r.visible,
      });
      await adminRpc("web_admin_links_save", { p_kind: "header", p_links: header.map(strip) }, session.token, ar);
      headerSaved = true;
      await adminRpc("web_admin_links_save", {
        p_kind: "footer",
        p_links: [...shop.map((r) => ({ ...strip(r), grp: "shop" })), ...pages.map((r) => ({ ...strip(r), grp: "pages" }))],
      }, session.token, ar);
      if (JSON.stringify(linksRef.current) !== snapAtSave) { setSaved(false); setError(ar ? "اتحفظ اللي كان مكتوب وقت ما دوست حفظ، بس فيه تعديلات اتعملت أثناء الحفظ ولسه ما اتحفظتش — دوس حفظ تاني." : "What was on screen when you pressed Save was saved, but edits made during saving are not saved yet — press Save again."); }
      else setSaved(true);
    } catch (e: any) {
      const msg = e?.message || "error";
      setError(headerSaved
        ? (ar ? `لينكات الهيدر اتحفظت، بس لينكات الفوتر فشلت: ${msg} — دوس «حفظ» تاني بعد ما تصلّح السبب.` : `Header links were saved, but footer links failed: ${msg} — press Save again once fixed.`)
        : msg);
    } finally { setBusy(false); }
  }

  if (!ready) return <Loading />;

  return (
    <div className="max-w-4xl space-y-4">
      {loadFailed && (
        <Banner>
          {ar ? "مش قادرين نحمّل اللينكات المحفوظة، فاللي شايفه افتراضي والحفظ مقفول عشان ما نمسحش المحفوظ. " : "Could not load the saved links, so these are defaults and saving is locked. "}
          <button type="button" className="font-bold underline" onClick={() => setReload((n) => n + 1)}>{ar ? "حاول تاني" : "Try again"}</button>
        </Banner>
      )}
      {missing && (
        <Banner>
          {ar
            ? "الشاشة دي شغالة على اللينكات الحالية. عشان الحفظ يشتغل، شغّل ملف sql/13_web_site_editable.sql مرة واحدة في Supabase."
            : "This screen is showing the current links. To save, run sql/13_web_site_editable.sql once in Supabase."}
        </Banner>
      )}
      <p className="text-sm text-neutral-600">
        {ar
          ? "الترتيب هنا هو ترتيب الظهور. الهيدر بياخد أول ٧ لينكات على الشاشات الكبيرة، والقايمة كلها في منيو الموبايل. لو سبت قايمة فاضية، الموقع بيرجع للينكات الافتراضية."
          : "Order here is display order. The header shows the first 7 links on desktop and the full list in the mobile menu. An empty list falls back to the default links."}
      </p>
      <LinkList ar={ar} title={ar ? "هيدر الموقع" : "Header links"} hint={ar ? "اللي فوق خالص في كل صفحة." : "The bar at the top of every page."} rows={header} setRows={(v) => { setSaved(false); setHeader(v); }} cats={cats} kind="header" grp="main" />
      <LinkList ar={ar} title={ar ? "الفوتر — عمود «تسوّق»" : "Footer — Shop column"} hint={ar ? "أول عمود لينكات في الفوتر." : "The first links column in the footer."} rows={shop} setRows={(v) => { setSaved(false); setShop(v); }} cats={cats} kind="footer" grp="shop" />
      <LinkList ar={ar} title={ar ? "الفوتر — عمود الصفحات" : "Footer — Pages column"} hint={ar ? "عمود الصفحات تحت اسم المتجر." : "The pages column under the store name."} rows={pages} setRows={(v) => { setSaved(false); setPages(v); }} cats={cats} kind="footer" grp="pages" />
      {error && <ErrorLine>{error}</ErrorLine>}
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" onClick={save} disabled={busy || missing || loadFailed}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
        {saved && <SavedLine ar={ar} />}
      </div>
    </div>
  );
}

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "القوائم واللينكات" : "Menu & links"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
