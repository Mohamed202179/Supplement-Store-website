"use client";
// Home page content: hero, announcement bar, the three figures, logo and brand colours.
// Empty text falls back to the built-in copy; an empty figure number drops that figure.
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, Check, Loader2, Trash2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { useAdminPreviewValues } from "@/components/AdminPreview";
import { adminRpc, adminUploadImage, isMissingFn, type AdminSession } from "@/lib/admin";
import { Banner, Select } from "@/components/AdminUI";
import { LINKABLE_PAGES } from "@/lib/links";
import { ACCESSORIES_CATEGORY, DEFAULT_HERO_CTA } from "@/lib/heroCta";
import { fillShippingNumbers, retokenizeShipping, type ShippingNumbers } from "@/lib/shipping";
import { DD_SLIDE_IMAGES, DD_SLIDES_KEY, parseDdSlides, serializeDdSlides, type DdSlideText } from "@/lib/ddSlides";
import type { Lang } from "@/lib/types";
import CatCardsAdmin from "./CatCardsAdmin";
import { corruptJsonArray, CORRUPT_MSG } from "@/lib/corruptJson";
import { DD_CAT_CARDS_KEY } from "@/lib/ddCatCards";

type Values = Record<string, string>;

const COLORS: { key: string; ar: string; en: string }[] = [
  { key: "color_500", ar: "اللون الأساسي", en: "Primary" },
  { key: "color_600", ar: "الأساسي الغامق", en: "Primary dark" },
  { key: "color_700", ar: "الغامق للنص", en: "Dark text" },
  { key: "color_dark", ar: "الغامق (الهيدر)", en: "Dark (header)" },
  { key: "color_darker", ar: "الأغمق (خلفية الهيرو والتاب)", en: "Darkest (hero and tab)" },
  { key: "color_accent", ar: "لون التمييز", en: "Accent" },
  { key: "color_100", ar: "حلقة التركيز", en: "Focus ring" },
  { key: "color_50", ar: "الخلفية الفاتحة", en: "Soft background" },
];

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border p-5">
      <h2 className="mb-3 text-sm font-black text-brand-700">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

// رقم مكتوب في الإعدادات كنص؛ الفاضي بيرجع الاحتياطي.
function toNum(v: string | undefined, fallback: number) {
  const raw = String(v ?? "").trim();
  const n = Number(raw.replace(/[^\d.]/g, ""));
  return raw !== "" && Number.isFinite(n) ? n : fallback;
}

function Field({ label, value, onChange, area, dir, hint, maxLength }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; dir?: "ltr"; hint?: string; maxLength?: number }) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-neutral-700">{label}</span>
      {area ? (
        <textarea className="input mt-1 min-h-[90px] w-full" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="input mt-1 w-full" dir={dir} maxLength={maxLength} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && <span className="mt-1 block text-[11px] text-neutral-500">{hint}</span>}
    </label>
  );
}

function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  const [values, setValues] = useState<Values | null>(null);

  // المعاينة بتقرا القيم اللي في الفورم دلوقتي، مش المحفوظة.
  useAdminPreviewValues(values as Record<string, string> | null);
  const [busy, setBusy] = useState(false);
  const valuesRef = useRef<Values | null>(null);
  valuesRef.current = values;
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [couponSynced, setCouponSynced] = useState(false);
  // أقسام المتجر الحقيقية عشان الزرار التاني يختار منها، مش لينك مكتوب بإيده.
  const [cats, setCats] = useState<{ slug: string; name: string }[]>([]);
  // كروت الأقسام ما تتركبش غير لما قراءتا الأقسام والصور تنجحا فعلًا:
  // تركيبها من بيانات متأخرة كان ممكن يحفظ قائمة ناقصة فوق الرئيسية.
  const [catDataParts, setCatDataParts] = useState(0);
  const [catDataFailed, setCatDataFailed] = useState(false);
  // صور بلاطات «تسوّق حسب القسم»: القسم ← لينك الصورة.
  const [imgs, setImgs] = useState<Record<string, string> | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const draftsRef = useRef<Record<string, string>>({});
  draftsRef.current = drafts;
  const [imgBusy, setImgBusy] = useState<ReadonlySet<string>>(new Set());
  const [imgError, setImgError] = useState("");
  const [imgSaved, setImgSaved] = useState("");
  // صور بانرات الهيرو التلاتة: نفس الرفع بتاع صور الأقسام.
  const [slideBusy, setSlideBusy] = useState<ReadonlySet<number>>(new Set());
  const [slideError, setSlideError] = useState("");
  // صورة نافذة عرض الترحيب: نفس صندوق الصور وحدود المقاس بتاعة بانرات الهيرو.
  const [offerImgBusy, setOfferImgBusy] = useState(false);
  const [offerImgError, setOfferImgError] = useState("");
  // لسه ملف الـ SQL الجديد ما اتشغّلش: الزرار بيتعرض صح لكن حفظه محتاج الملف.
  const [needsSql, setNeedsSql] = useState<string[]>([]);

  // كود/نسبة عرض الترحيب زي ما اتحمّلوا: المزامنة بتحصل بس لو اتغيروا
  // في الشاشة دي فعلًا، فحفظ هيرو ما يرجّعش نسبة اتعدلت من شاشة الكوبونات.
  const loadedOffer = useRef<{ code: string; percent: string } | null>(null);
  // لقطة التحميل: الحفظ بيبعت المفاتيح المتغيرة بس، فحفظ صغير من تبويب
  // قديم ما يرجّعش مفاتيح عدّلها تبويب/جهاز تاني لقيم وقت التحميل.
  const loadedValues = useRef<Values | null>(null);
  useEffect(() => {
    let live = true;
    adminRpc<Values>("web_admin_settings", {}, session.token, ar)
      .then((v) => {
        if (!live) return;
        loadedOffer.current = { code: (v?.ui_offer_code ?? "").trim().toUpperCase(), percent: (v?.ui_offer_percent ?? "").trim() };
        loadedValues.current = { ...(v || {}) };
        setValues(v || {});
      })
      .catch((e: any) => { if (live) setError(e?.message || "error"); });
    adminRpc<{ categories?: { slug: string; name: string }[] }>("web_admin_links", {}, session.token, ar)
      .then((v) => { if (live) { setCats(v?.categories ?? []); setCatDataParts((n) => n + 1); } })
      .catch(() => { if (live) setCatDataFailed(true); });
    adminRpc<{ category_id: string; name: string; image_url: string }[]>("web_admin_category_images", {}, session.token, ar)
      .then((v) => {
        if (!live) return;
        const list = Array.isArray(v) ? v : [];
        setImgs(Object.fromEntries(list.map((i) => [i.category_id, i.image_url ?? ""])));
        setCatDataParts((n) => n + 1);
      })
      .catch(() => { if (live) { setImgs({}); setCatDataFailed(true); } });
    return () => { live = false; };
  }, [session.token, ar]);

  function set(key: string, value: string) {
    setSaved(false);
    setValues((v) => ({ ...(v || {}), [key]: value }));
  }

  // بانرات الهيرو: قراءة/كتابة مفتاح واحد، وكل خانة فاضية = النص الحالي زي ما هو.
  const slides = parseDdSlides(values?.ui_dd_slides_json);
  function setSlide(i: number, key: keyof DdSlideText, value: string) {
    // تحديث وظيفي من أحدث values: رفع صورة بيخلص بعد await، فبناء
    // المصفوفة من لقطة render قديمة كان بيمسح تعديلات اتعملت أثناء الرفع.
    setSaved(false);
    setValues((v) => {
      const cur = parseDdSlides(v?.[DD_SLIDES_KEY]);
      const next = cur.map((sl, k) => (k === i ? { ...sl, [key]: value } : sl));
      return { ...(v || {}), [DD_SLIDES_KEY]: serializeDdSlides(next) };
    });
  }
  async function uploadSlideImage(i: number, file: File | undefined, desktop = false) {
    if (!file) return;
    // مجموعة عمليات: رفعين متزامنين لشريحتين، انتهاء الأول ما يصفّرش
    // قفل الحفظ والثاني لسه شغال (كان بيبان «اتحفظ» والصورة ما اتحفظتش).
    setSlideBusy((s) => new Set(s).add(i)); setSlideError("");
    try {
      const url = await adminUploadImage(file, "hero", session.token);
      setSlide(i, desktop ? "img_desktop" : "img", url);
    } catch (e: any) {
      setSlideError(e?.message || "error");
    } finally { setSlideBusy((s) => { const n = new Set(s); n.delete(i); return n; }); }
  }

  async function uploadOfferImage(file: File | undefined) {
    if (!file) return;
    setOfferImgBusy(true); setOfferImgError("");
    try {
      const url = await adminUploadImage(file, "hero", session.token);
      set("ui_offer_image", url);
    } catch (e: any) {
      setOfferImgError(e?.message || "error");
    } finally { setOfferImgBusy(false); }
  }

  async function save() {
    if (!values) return;
    if ((values.ui_offer_code ?? "").trim().length > 40) {
      setError(ar ? "كود عرض الترحيب أطول من ٤٠ حرف، وطلب الشراء هيرفضه. قصّره قبل الحفظ." : "The welcome offer code is longer than 40 characters and checkout will refuse it. Shorten it before saving.");
      return;
    }
    // تحقق الكود والنسبة قبل أي حفظ لو اتغيروا هنا: نسبة صفر/١٠٠/سالبة/
    // غير رقمية ما تتحفظش في الإعدادات وتسيب الكوبون على القديم بصمت،
    // والكسر بيقف لحد قرار المالك (العرض بيقرب والخصم كان بياخد الكسر).
    const normPct = (t: string) => t
      .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))
      .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
      .replace(/٫/g, ".").trim();
    const offerChanged =
      (values.ui_offer_code ?? "").trim().toUpperCase() !== (loadedOffer.current?.code ?? "") ||
      normPct(values.ui_offer_percent ?? "") !== normPct(loadedOffer.current?.percent ?? "");
    if (offerChanged && (values.ui_offer_code ?? "").trim()) {
      const pct = Number(normPct(values.ui_offer_percent ?? ""));
      if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) {
        setError(ar ? "نسبة عرض الترحيب لازم تكون رقم أكبر من صفر وأقل من ١٠٠ قبل الحفظ." : "The welcome offer percent must be a number above zero and below 100 before saving.");
        return;
      }
      if (!Number.isInteger(pct)) {
        setError(ar ? "نسبة عرض الترحيب كسرية — اكتب نسبة صحيحة عشان اللي يتعرض للعميل يبقى اللي يتخصم بالظبط." : "The welcome offer percent is fractional — use a whole percent so what is shown is exactly what is deducted.");
        return;
      }
    }
    const snapAtSave = JSON.stringify(values);
    setBusy(true); setError("");
    const base: Values = {};
    for (const k of [
      "hero_title_ar", "hero_title_en", "hero_text_ar", "hero_text_en", "announce_ar", "announce_en",
      "stat_1_value", "stat_1_suffix_ar", "stat_1_suffix_en", "stat_1_label_ar", "stat_1_label_en",
      "stat_2_value", "stat_2_suffix_ar", "stat_2_suffix_en", "stat_2_label_ar", "stat_2_label_en",
      "stat_3_value", "stat_3_suffix_ar", "stat_3_suffix_en", "stat_3_label_ar", "stat_3_label_en",
      "logo_url", "color_50", "color_100", "color_500", "color_600", "color_700", "color_dark", "color_darker", "color_accent",
      "ui_offer_code", "ui_offer_percent", "ui_offer_image", "ui_dd_slides_json",
    ]) base[k] = values[k] ?? "";
    // النص بيتخزن برمزه ({free} / {flat}) مش بالرقم اللي ظهر للعميل، فالحفظ
    // عمره ما بيجمّد الرقم جوه النص لو حد كتبه بين قوسين.
    // شرائح محفوظة تالفة: ما نكتبش فوقها نسخة فاضية — المفتاح بيخرج من
    // الحفظ والأصل يفضل زي ما هو لحد ما يتصلح من مصدره.
    const slidesCorrupt = corruptJsonArray(values.ui_dd_slides_json);
    if (slidesCorrupt) delete base.ui_dd_slides_json;
    base.announce_ar = retokenizeShipping(base.announce_ar, shipNums);
    base.announce_en = retokenizeShipping(base.announce_en, shipNums);
    // أرقام عربية في نسبة العرض وقيم الإحصاءات بتتطبع لاتينية قبل الحفظ:
    // كانت بتتقبل هنا ثم قراءة الموقع بـNumber() تطلع NaN فيختفي العرض/
    // الإحصاء بصمت. القيمة الرقمية نفسها ما بتتغيرش.
    for (const k of ["ui_offer_percent", "stat_1_value", "stat_2_value", "stat_3_value"]) {
      if (base[k] !== undefined) base[k] = normPct(base[k]);
    }
    // المفاتيح المتغيرة بس مقارنة بلقطة التحميل (نفس التطبيع على اللقطة).
    const loaded = loadedValues.current;
    if (loaded) {
      for (const k of Object.keys(base)) {
        let before = loaded[k] ?? "";
        if (k === "announce_ar" || k === "announce_en") before = retokenizeShipping(before, shipNums);
        if (["ui_offer_percent", "stat_1_value", "stat_2_value", "stat_3_value"].includes(k)) before = normPct(before);
        if (base[k] === before) delete base[k];
      }
    }
    // الزرار التاني: بيتحفظ مع نفس الزرار، ولو قاعدة البيانات لسه محتاجة ملف sql/14
    // بنحفظ باقي الإعدادات ونقوله يشغّل الملف بدل ما الحفظ كله يفشل.
    const cta: Values = {
      hero_cta2_label_ar: values.hero_cta2_label_ar ?? "",
      hero_cta2_label_en: values.hero_cta2_label_en ?? "",
      hero_cta2_target_type: ctaType,
      hero_cta2_target: ctaType === "all" ? "" : ctaTarget,
    };
    // الحفظ بيحاول بالمفاتيح كلها. لو مفتاح جديد لسه مش مسموح في قاعدة البيانات
    // (ملف SQL ما اتشغّلش)، بنحفظ اللي ينفع ونقول للمالك يشغّل الملف، بدل ما الحفظ كله يفشل.
    if (loaded) {
      for (const k of Object.keys(cta)) if (cta[k] === (loaded[k] ?? "")) delete cta[k];
    }
    const withoutPalette: Values = { ...base };
    for (const k of ["color_100", "color_700", "color_darker"]) delete withoutPalette[k];
    const attempts: { values: Values; missing: string }[] = [
      { values: { ...base, ...cta }, missing: "" },
      { values: { ...withoutPalette, ...cta }, missing: "sql/21_brand_palette_keys.sql" },
      { values: { ...withoutPalette }, missing: "sql/14_web_hero_button.sql" },
    ];
    // النسبة اللي بيكتبها هنا هي نفسها اللي بتتخصم: بنحدّث كوبون بنفس الكود
    // على نفس النسبة، ولو الكوبون مش موجود بنعمله. مكان واحد بس يعدّل منه.
    const offerCode = (values.ui_offer_code ?? "").trim().toUpperCase();
    const offerPercent = Number((values.ui_offer_percent ?? "")
      .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))
      .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
      .replace(/٫/g, ".").trim());
    let failure: any = null;
    try {
      for (const a of attempts) {
        try {
          if (Object.keys(a.values).length) await adminRpc("web_admin_settings_save", { p_values: a.values }, session.token, ar);
          if (loadedValues.current) Object.assign(loadedValues.current, a.values);
          setNeedsSql(a.missing ? [a.missing] : []);
          setSaved(JSON.stringify(valuesRef.current) === snapAtSave);
          failure = null;
          break;
        } catch (e: any) {
          failure = e;
          if (!/مفتاح غير معروف/.test(String(e?.message ?? ""))) break;
        }
      }
      if (failure) throw failure;

      // مزامنة كوبون العرض مع النسبة المكتوبة — النسبة بس. لو الكوبون موجود
      // أصلًا، قيوده (حد أدنى/استخدام/تواريخ) وحالة تفعيله بتفضل زي ما هي:
      // حفظ محتوى الرئيسية ما يمسحش قيود اتظبطت من شاشة الكوبونات ولا
      // يعيد تفعيل كوبون موقوف. ولو قراءة الكوبونات فشلت، ما بنزامنش خالص
      // بدل ما نمسح قيود مش شايفينها.
      if (offerChanged && offerCode && offerPercent > 0 && offerPercent < 100) {
        type CouponRow = { code: string; kind?: string; min_total: number; max_uses: number | null; starts_at: string | null; ends_at: string | null; is_active: boolean };
        const rows = await adminRpc<CouponRow[]>("web_admin_coupons", {}, session.token, ar).catch(() => null);
        if (!Array.isArray(rows)) {
          setCouponSynced(false);
          setError(ar ? "إعدادات الرئيسية اتحفظت، بس مزامنة كوبون الترحيب فشلت عشان قراءة الكوبونات وقعت — الكوبون لسه على قيمته القديمة. حاول تحفظ تاني." : "Home settings saved, but syncing the welcome coupon failed because reading coupons failed — the coupon still has its old value. Save again to retry.");
        } else {
          const existing = rows.find((c) => (c.code ?? "").toUpperCase() === offerCode);
          if (existing && existing.kind && existing.kind !== "percent") {
            // كوبون مبلغ ثابت ما يتحولش لنسبة بصمت من شاشة الرئيسية.
            setCouponSynced(false);
            setError(ar ? "إعدادات الرئيسية اتحفظت، بس الكوبون ده مبلغ ثابت مش نسبة، فما حوّلناهوش. عدّله من شاشة الكوبونات لو عايز تغيّر نوعه." : "Home settings saved, but that coupon is a fixed amount, not a percent, so it was not converted. Change its type from the Coupons screen if you want.");
          } else {
            try {
              await adminRpc("web_admin_coupon_save", {
                p_code: offerCode, p_kind: "percent", p_value: offerPercent,
                p_min_total: existing ? Number(existing.min_total) || 0 : 0,
                p_max_uses: existing ? existing.max_uses : null,
                p_starts_at: existing ? existing.starts_at : null,
                p_ends_at: existing ? existing.ends_at : null,
                p_is_active: existing ? existing.is_active : true,
                p_original_code: existing ? offerCode : null,
              }, session.token, ar);
              setCouponSynced(true);
              loadedOffer.current = { code: offerCode, percent: String(offerPercent) };
            } catch (e: any) {
              setCouponSynced(false);
              setError(ar ? `إعدادات الرئيسية اتحفظت، بس مزامنة كوبون الترحيب فشلت: ${e?.message || "error"} — الكوبون لسه على قيمته القديمة.` : `Home settings saved, but syncing the welcome coupon failed: ${e?.message || "error"} — the coupon still has its old value.`);
            }
          }
        }
      } else {
        setCouponSynced(false);
        if (!offerChanged) loadedOffer.current = { code: offerCode, percent: (values.ui_offer_percent ?? "").trim() };
      }
      if (JSON.stringify(valuesRef.current) !== snapAtSave) {
        setSaved(false);
        setError((prev) => prev || (ar ? "اتحفظ اللي كان مكتوب وقت ما دوست حفظ، بس فيه تعديلات اتعملت أثناء الحفظ ولسه ما اتحفظتش — دوس حفظ تاني." : "What was on screen when you pressed Save was saved, but edits made during saving are not saved yet — press Save again."));
      }
      if (slidesCorrupt) {
        setError((prev) => prev || (ar ? CORRUPT_MSG.ar : CORRUPT_MSG.en));
      }
    } catch (e: any) { setError(e?.message || "error"); } finally { setBusy(false); }
  }

  if (!values) {
    return <div className="py-16 text-center text-neutral-400">{error ? <span className="text-red-700">{error}</span> : <Loader2 className="mx-auto animate-spin" />}</div>;
  }

  // صورة قسم واحدة: بنحفظ اللينك، ولينك فاضي بيرجّع البلاطة للتدرّج اللوني.
  async function saveImage(categoryId: string, url: string) {
    // نفس قاعدة لينكات صور المنتجات: https أو مسار محلي بس، فـhttp
    // وprotocol-relative وسكيمات تانية ما تتسجلش صورة قسم بصمت.
    if (url && !/^(https:\/\/|\/(?!\/))/i.test(url)) {
      setImgError(ar ? "لينك الصورة لازم يبدأ بـ https:// أو / (مش http ومش //)" : "The image link must start with https:// or / (not http, not //)");
      return;
    }
    const draftAtSave = draftsRef.current[categoryId] ?? "";
    setImgBusy((s) => new Set(s).add(categoryId)); setImgError(""); setImgSaved("");
    try {
      const r = await adminRpc<{ image_url?: string }>("web_admin_category_image_save",
        { p_category_id: categoryId, p_image_url: url }, session.token, ar);
      setImgs((m) => ({ ...(m || {}), [categoryId]: r?.image_url ?? url }));
      // لينك جديد اتكتب أثناء الحفظ ما يتمسحش بتصفير الخانة.
      if ((draftsRef.current[categoryId] ?? "") === draftAtSave) {
        setDrafts((d) => ({ ...d, [categoryId]: "" }));
      }
      setImgSaved(categoryId);
    } catch (e: any) {
      setImgError(e?.message || "error");
    } finally { setImgBusy((s) => { const n = new Set(s); n.delete(categoryId); return n; }); }
  }

  async function uploadImage(categoryId: string, file: File | undefined) {
    if (!file) return;
    setImgBusy((s) => new Set(s).add(categoryId)); setImgError(""); setImgSaved("");
    try {
      const url = await adminUploadImage(file, categoryId, session.token);
      await saveImage(categoryId, url);
    } catch (e: any) {
      setImgError(e?.message || "error");
    } finally { setImgBusy((s) => { const n = new Set(s); n.delete(categoryId); return n; }); }
  }

  // أرقام الشحن زي ما هي محفوظة، عشان معاينة الشريط والحفظ يستخدموا نفس الأرقام.
  const shipNums: ShippingNumbers = {
    shippingFlat: toNum(values.shipping_flat, 0),
    freeFrom: toNum(values.free_shipping_from, 0),
  };
  const ctaType = (values.hero_cta2_target_type ?? "").trim() || DEFAULT_HERO_CTA.targetType;
  const ctaTarget = (values.hero_cta2_target ?? "").trim() || DEFAULT_HERO_CTA.target;
  const catOptions = cats.length > 0
    ? cats.map((c) => ({ value: c.slug, label: c.name }))
    : [{ value: ACCESSORIES_CATEGORY, label: "Accessories" }];

  return (
    <div className="max-w-3xl space-y-4">
      <Card title={ar ? "أول حاجة بيشوفها العميل (الهيرو)" : "The hero"}>
        <Field label={ar ? "العنوان — عربي" : "Headline — Arabic"} value={values.hero_title_ar ?? ""} onChange={(v) => set("hero_title_ar", v)} />
        <Field label={ar ? "العنوان — إنجليزي" : "Headline — English"} value={values.hero_title_en ?? ""} onChange={(v) => set("hero_title_en", v)} />
        <Field label={ar ? "النص — عربي" : "Subtext — Arabic"} area value={values.hero_text_ar ?? ""} onChange={(v) => set("hero_text_ar", v)} />
        <Field label={ar ? "النص — إنجليزي" : "Subtext — English"} area value={values.hero_text_en ?? ""} onChange={(v) => set("hero_text_en", v)} />
      </Card>

      <Card title={ar ? "الزرار التاني في الهيرو" : "The hero's second button"}>
        <p className="text-xs text-neutral-500">
          {ar
            ? "الزرار اللي جنب «تسوّق». الاسم بيظهر زي ما تكتبه، ولو سيبته فاضي بياخد اسم القسم. الهدف بتختاره من أقسام المتجر أو صفحات الموقع اللي موجودة فعلًا."
            : "The button next to Shop. The label shows as you type it, and an empty label uses the category name. The target comes from the real store categories and site pages."}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label={ar ? "اسم الزرار — عربي" : "Button label — Arabic"} value={values.hero_cta2_label_ar ?? ""} onChange={(v) => set("hero_cta2_label_ar", v)} hint={ar ? "سيبه فاضي وبياخد اسم القسم." : "Leave empty to use the category name."} />
          <Field label={ar ? "اسم الزرار — إنجليزي" : "Button label — English"} dir="ltr" value={values.hero_cta2_label_en ?? ""} onChange={(v) => set("hero_cta2_label_en", v)} />
          <Select
            label={ar ? "يودّي على" : "Goes to"}
            value={ctaType}
            onChange={(v) => {
              set("hero_cta2_target_type", v);
              if (v === "category" && !cats.some((c) => c.slug === ctaTarget)) set("hero_cta2_target", cats[0]?.slug ?? ACCESSORIES_CATEGORY);
              if (v === "page" && !LINKABLE_PAGES.some((p) => p.slug === ctaTarget)) set("hero_cta2_target", "about");
            }}
            options={[
              { value: "category", label: ar ? "قسم من المتجر" : "A store category" },
              { value: "page", label: ar ? "صفحة من الموقع" : "A site page" },
              { value: "all", label: ar ? "كل المنتجات" : "All products" },
            ]}
          />
          {ctaType === "category" && (
            <Select label={ar ? "القسم" : "Category"} value={ctaTarget} onChange={(v) => set("hero_cta2_target", v)} options={catOptions} />
          )}
          {ctaType === "page" && (
            <Select label={ar ? "الصفحة" : "Page"} value={ctaTarget} onChange={(v) => set("hero_cta2_target", v)}
              options={LINKABLE_PAGES.map((p) => ({ value: p.slug, label: ar ? p.ar : p.en }))} />
          )}
        </div>
      </Card>

      <Card title={ar ? "بانرات الهيرو (٣ شرائح)" : "Hero banners (3 slides)"}>
        <p className="text-xs text-neutral-500">
          {ar
            ? "لكل شريحة: صورتها والكلام اللي عليها (الشارة الصغيرة، العنوان، الوصف، واسم الزرار واللينك اللي يروح له). أي خانة تسيبها فاضية بتفضل زي ما هي دلوقتي بالحرف — يعني مفيش حاجة بتتغير لحد ما تكتب بنفسك. صور الشرائح اللي مش هترفعها بتفضل زي ما هي."
            : "For each slide: its photo and the words on it (the small badge, the headline, the subline, and the button label and where it goes). Anything you leave empty stays exactly as it is now, so nothing changes until you type. Slides you do not upload a photo for keep their current one."}
        </p>
        {[0, 1, 2].map((i) => {
          const sl = slides[i];
          const names = ar
            ? ["الشريحة ١ — الهيرو", "الشريحة ٢ — عرض الأسبوع", "الشريحة ٣ — استشارة واتساب"]
            : ["Slide 1 — Hero", "Slide 2 — Deal of the week", "Slide 3 — Free consultation"];
          const img = sl.img || DD_SLIDE_IMAGES[i];
          const busy = slideBusy.has(i);
          return (
            <div key={i} className="space-y-2 rounded-lg border p-3">
              <div className="flex items-center gap-3">
                <div className="h-16 w-24 shrink-0 overflow-hidden rounded bg-neutral-100"
                  style={{ backgroundImage: `url("${img}")`, backgroundSize: "cover", backgroundPosition: "center" }} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black">{names[i]}</p>
                  <p className="truncate text-[11px] text-neutral-500" dir="ltr">
                    {sl.img || (ar ? "الصورة الحالية" : "Current photo")}
                  </p>
                </div>
                <label className={`btn btn-outline cursor-pointer py-1 text-xs ${busy ? "opacity-50" : ""}`}>
                  {busy ? "…" : (ar ? "ارفع صورة" : "Upload")}
                  <input type="file" accept="image/*" className="hidden" disabled={busy}
                    onChange={(e) => uploadSlideImage(i, e.target.files?.[0])} />
                </label>
                {sl.img && (
                  <button type="button" className="text-xs text-red-700" disabled={busy}
                    onClick={() => setSlide(i, "img", "")}>{ar ? "شيل" : "Remove"}</button>
                )}
              </div>
              <Field label={ar ? "لينك الصورة (موبايل)" : "Image URL (mobile)"} dir="ltr" value={sl.img}
                onChange={(v) => setSlide(i, "img", v)}
                hint={ar ? "سيبه فاضي والصورة الحالية تفضل زي ما هي. دي الصورة اللي بتظهر على الموبايل." : "Leave empty to keep the current photo. This is the mobile photo."} />
              {/* صورة الديسكتوب: اختيارية — لو فاضية، الديسكتوب بياخد صورة الموبايل. */}
              <div className="space-y-2 rounded-lg bg-neutral-50 p-2">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-24 shrink-0 overflow-hidden rounded bg-neutral-200"
                    style={sl.img_desktop ? { backgroundImage: `url("${sl.img_desktop}")`, backgroundSize: "cover", backgroundPosition: "center" } : undefined} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-black">{ar ? "صورة الديسكتوب (اختياري)" : "Desktop photo (optional)"}</p>
                    <p className="truncate text-[11px] text-neutral-500" dir="ltr">
                      {sl.img_desktop || (ar ? "لو فاضية، الديسكتوب بياخد صورة الموبايل" : "Empty = desktop uses the mobile photo")}
                    </p>
                  </div>
                  <label className={`btn btn-outline cursor-pointer py-1 text-xs ${busy ? "opacity-50" : ""}`}>
                    {busy ? "…" : (ar ? "ارفع صورة الديسكتوب" : "Upload desktop")}
                    <input type="file" accept="image/*" className="hidden" disabled={busy}
                      onChange={(e) => uploadSlideImage(i, e.target.files?.[0], true)} />
                  </label>
                  {sl.img_desktop && (
                    <button type="button" className="text-xs text-red-700" disabled={busy}
                      onClick={() => setSlide(i, "img_desktop", "")}>{ar ? "شيل" : "Remove"}</button>
                  )}
                </div>
                <Field label={ar ? "لينك صورة الديسكتوب" : "Desktop image URL"} dir="ltr" value={sl.img_desktop}
                  onChange={(v) => setSlide(i, "img_desktop", v)}
                  hint={ar ? "سيبه فاضي والديسكتوب يستخدم صورة الموبايل." : "Leave empty and desktop uses the mobile photo."} />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label={ar ? "الشارة — عربي" : "Badge — Arabic"} value={sl.badge_ar} onChange={(v) => setSlide(i, "badge_ar", v)} />
                <Field label={ar ? "الشارة — إنجليزي" : "Badge — English"} dir="ltr" value={sl.badge_en} onChange={(v) => setSlide(i, "badge_en", v)} />
                <Field label={ar ? "العنوان — عربي" : "Headline — Arabic"} area value={sl.title_ar} onChange={(v) => setSlide(i, "title_ar", v)} />
                <Field label={ar ? "العنوان — إنجليزي" : "Headline — English"} area value={sl.title_en} onChange={(v) => setSlide(i, "title_en", v)} />
                <Field label={ar ? "الوصف — عربي" : "Subline — Arabic"} area value={sl.text_ar} onChange={(v) => setSlide(i, "text_ar", v)} />
                <Field label={ar ? "الوصف — إنجليزي" : "Subline — English"} area value={sl.text_en} onChange={(v) => setSlide(i, "text_en", v)} />
                <Field label={ar ? "اسم الزرار — عربي" : "Button label — Arabic"} value={sl.btn_ar} onChange={(v) => setSlide(i, "btn_ar", v)} />
                <Field label={ar ? "اسم الزرار — إنجليزي" : "Button label — English"} dir="ltr" value={sl.btn_en} onChange={(v) => setSlide(i, "btn_en", v)} />
              </div>
              <Field label={ar ? "الزرار يودّي على" : "Button goes to"} dir="ltr" value={sl.href}
                onChange={(v) => setSlide(i, "href", v)}
                hint={ar
                  ? (i === 1 ? "سيبه فاضي ويروح على كل المنتجات. الصفحة بتقبل لينك كامل أو مسار زي /ar/collections/all" : i === 2 ? "سيبه فاضي ويروح على واتساب المتجر." : "سيبه فاضي ويروح على كل المنتجات.")
                  : (i === 1 ? "Leave empty to go to all products. Full URLs or a path like /ar/collections/all." : i === 2 ? "Leave empty to open the store's WhatsApp." : "Leave empty to go to all products.")} />
              {i === 1 && (
                <p className="text-[11px] text-neutral-500">
                  {ar
                    ? "لو سبت العنوان والوصف فاضيين، نسبة الخصم والعدّاد بيتحسبوا لوحدهم من الكتالوج. أول ما تكتب نص من عندك، النص بتاعك هو اللي يظهر."
                    : "While the headline and subline stay empty, the discount percentage and the countdown are worked out from the catalog. As soon as you type your own text, yours is what shows."}
                </p>
              )}
            </div>
          );
        })}
        {slideError && <p className="text-xs text-red-700">{slideError}</p>}
      </Card>

      <Card title={ar ? "صور الأقسام (تسوّق حسب القسم)" : "Category tile images"}>
        <p className="text-xs text-neutral-500">
          {ar
            ? "ارفع صورة من جهازك أو الصق لينك صورة. الصورة بتبقى خلفية البلاطة والاسم بيفضل فوقها، وبنخفّف الإضاءة تحت الاسم عشان يفضل مقروء. القسم اللي من غير صورة بيفضل بالتدرّج اللوني زي دلوقتي."
            : "Upload a photo or paste an image URL. The photo becomes the tile background with the label on top, darkened under the label so it stays readable. A category without a photo keeps its current gradient."}
        </p>
        {imgs === null && <p className="text-xs text-neutral-400">…</p>}
        {imgs !== null && cats.length === 0 && (
          <p className="text-xs text-neutral-500">{ar ? "مش لاقي أقسام. جرّب تحديث الصفحة." : "No categories loaded. Try reloading."}</p>
        )}
        {(imgs !== null ? cats : []).map((c) => {
          const img = imgs?.[c.slug] ?? "";
          const busy = imgBusy.has(c.slug);
          return (
            <div key={c.slug} className="rounded-lg border p-3">
              <div className="flex items-center gap-3">
                <div
                  className="h-16 w-24 shrink-0 overflow-hidden rounded"
                  style={img
                    ? { backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.2), rgba(0,0,0,0.8)), url("${img}")`, backgroundSize: "cover", backgroundPosition: "center" }
                    : { background: "linear-gradient(135deg, #e11d48, #111)" }}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black">{c.name}</p>
                  <p className="truncate text-[11px] text-neutral-500" dir="ltr">
                    {img || (ar ? "من غير صورة — التدرّج الحالي" : "No photo — current gradient")}
                  </p>
                </div>
                <label className={`btn btn-outline cursor-pointer py-1 text-xs ${busy ? "opacity-50" : ""}`}>
                  {busy ? "…" : (ar ? "ارفع صورة" : "Upload")}
                  <input type="file" accept="image/*" className="hidden" disabled={busy}
                    onChange={(e) => uploadImage(c.slug, e.target.files?.[0])} />
                </label>
                {img && (
                  <button type="button" className="text-xs text-red-700" disabled={busy}
                    onClick={() => saveImage(c.slug, "")}>{ar ? "شيل" : "Remove"}</button>
                )}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  className="input flex-1 text-xs" dir="ltr" placeholder="https://…"
                  value={drafts[c.slug] ?? ""}
                  onChange={(e) => setDrafts((d) => ({ ...d, [c.slug]: e.target.value }))}
                />
                <button type="button" className="btn btn-outline py-1 text-xs" disabled={busy || !(drafts[c.slug] ?? "").trim()}
                  onClick={() => saveImage(c.slug, (drafts[c.slug] ?? "").trim())}>
                  {ar ? "حفظ اللينك" : "Save URL"}
                </button>
              </div>
              {imgSaved === c.slug && <p className="mt-1 text-[11px] font-bold text-green-700">{ar ? "اتحفظت" : "Saved"}</p>}
            </div>
          );
        })}
        {imgError && <p className="text-xs text-red-700">{imgError}</p>}
        {catDataParts >= 2 && !catDataFailed ? (
          <CatCardsAdmin ar={ar} token={session.token} cats={cats}
            imgs={imgs ?? {}} initial={values?.[DD_CAT_CARDS_KEY] ?? ""} />
        ) : (
          <p className="rounded-lg bg-neutral-50 p-3 text-xs text-neutral-500">
            {catDataFailed
              ? (ar ? "مش قادرين نحمّل الأقسام وصورها، فكروت الأقسام مقفولة عشان حفظ ناقص ما يمسحش ترتيب الرئيسية. حدّث الصفحة وحاول تاني." : "Could not load categories and their images, so category cards are locked to protect the saved home order. Refresh and try again.")
              : "…"}
          </p>
        )}
      </Card>

      <Card title={ar ? "الشريط المتحرك فوق" : "Announcement bar"}>
        <Field label={ar ? "عربي" : "Arabic"} value={values.announce_ar ?? ""} onChange={(v) => set("announce_ar", v)} hint={ar ? "سيبه فاضي لو مش عايزه. بدل ما تكتب رقم الشحن بإيدك، اكتب {free} لحد الشحن المجاني و{flat} لسعر الشحن، والرقم بييجي من «إعدادات المتجر» لوحده." : "Leave empty to hide it. Instead of typing the shipping figure, write {free} for the free-shipping threshold and {flat} for the shipping price; the site fills them from Store settings."} />
        <Field label={ar ? "إنجليزي" : "English"} value={values.announce_en ?? ""} onChange={(v) => set("announce_en", v)} />
        {(values.announce_ar ?? "").trim() !== "" && (
          <p className="rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-700">
            <span className="font-bold">{ar ? "هيظهر كده: " : "It will read: "}</span>
            {fillShippingNumbers(values.announce_ar ?? "", shipNums, "ar")}
          </p>
        )}
        {(values.announce_en ?? "").trim() !== "" && (
          <p className="rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-700" dir="ltr">
            <span className="font-bold">{ar ? "بالإنجليزي: " : "In English: "}</span>
            {fillShippingNumbers(values.announce_en ?? "", shipNums, "en")}
          </p>
        )}
      </Card>

      <Card title={ar ? "الأرقام (٣ أرقام تحت بعض)" : "The three figures"}>
        <p className="text-xs text-neutral-500">{ar ? "امسح الرقم لو مش عايز الرقم ده يظهر." : "Clear a number to drop that figure."}</p>
        {[1, 2, 3].map((i) => (
          <div key={i} className="rounded-lg bg-neutral-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-black">{ar ? `الرقم ${i}` : `Figure ${i}`}</span>
              <button type="button" className="text-xs text-neutral-500 hover:text-red-700" onClick={() => set(`stat_${i}_value`, "")}>
                <Trash2 size={13} className="inline" /> {ar ? "مسح" : "Clear"}
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <Field label={ar ? "الرقم" : "Number"} dir="ltr" value={values[`stat_${i}_value`] ?? ""} onChange={(v) => set(`stat_${i}_value`, v)} hint={ar ? "مثال: 50000 أو 4.8" : "e.g. 50000 or 4.8"} />
              <Field label={ar ? "بعد الرقم (عربي)" : "Suffix (ar)"} value={values[`stat_${i}_suffix_ar`] ?? ""} onChange={(v) => set(`stat_${i}_suffix_ar`, v)} hint="+ / ساعة" />
              <Field label={ar ? "بعد الرقم (إنجليزي)" : "Suffix (en)"} value={values[`stat_${i}_suffix_en`] ?? ""} onChange={(v) => set(`stat_${i}_suffix_en`, v)} hint="+ / h" />
              <Field label={ar ? "الوصف (عربي)" : "Label (ar)"} value={values[`stat_${i}_label_ar`] ?? ""} onChange={(v) => set(`stat_${i}_label_ar`, v)} />
              <Field label={ar ? "الوصف (إنجليزي)" : "Label (en)"} value={values[`stat_${i}_label_en`] ?? ""} onChange={(v) => set(`stat_${i}_label_en`, v)} />
            </div>
          </div>
        ))}
      </Card>

      <Card title={ar ? "اللوجو" : "Logo"}>
        <Field label={ar ? "لينك صورة اللوجو" : "Logo image URL"} dir="ltr" value={values.logo_url ?? ""} onChange={(v) => set("logo_url", v)}
          hint={ar ? "سيبه فاضي لاستخدام اللوجو الحالي. لازم يبدأ بـ https:// أو /" : "Leave empty to keep the current logo. Must start with https:// or /"} />
        {(values.logo_url ?? "").trim() !== "" && (
          <div className="rounded-lg bg-brand-darker p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={values.logo_url} alt="logo" className="h-8 w-auto" />
          </div>
        )}
      </Card>

      <Card title={ar ? "ألوان البراند" : "Brand colours"}>
        <p className="text-xs text-neutral-500">{ar ? "سيبه فاضي لاستخدام اللون الحالي. لازم HEX زي #3532c7." : "Leave empty to keep the current colour. HEX only, e.g. #3532c7."}</p>
        {COLORS.map((c) => (
          <div key={c.key} className="flex items-center gap-3">
            <input type="color" className="h-9 w-12 cursor-pointer rounded border" value={(values[c.key] || "#3532c7").slice(0, 7)}
              onChange={(e) => set(c.key, e.target.value)} />
            <span className="w-32 text-xs font-bold">{ar ? c.ar : c.en}</span>
            <input className="input w-40 font-mono text-xs" dir="ltr" value={values[c.key] ?? ""} placeholder="#3532c7" onChange={(e) => set(c.key, e.target.value)} />
          </div>
        ))}
      </Card>

      <Card title={ar ? "نافذة عرض الترحيب (الخصم)" : "Welcome offer popup"}>
        <p className="text-xs text-neutral-600">
          {ar
            ? "النافذة ما بتفتحش خالص لو الكود فاضي أو لو الكود مش موجود في «الكوبونات» وشغال. يعني الوعد اللي العميل بيشوفه هو خصم حقيقي بيتطبق في صفحة الدفع."
            : "The popup never opens while the code is empty, or while the code is not an active coupon. So the promise a visitor sees is a real discount that applies at checkout."}
        </p>
        <Field
          label={ar ? "كود الكوبون" : "Coupon code"}
          dir="ltr"
          maxLength={40}
          value={values.ui_offer_code ?? ""}
          onChange={(v) => set("ui_offer_code", v.toUpperCase().slice(0, 40))}
          hint={ar ? "لازم يكون نفس الكود اللي عملته في «الكوبونات». سيبه فاضي لو مش عايز النافذة." : "Must match a coupon you created under Coupons. Leave empty to keep the popup off."}
        />
        <Field
          label={ar ? "نسبة الخصم اللي تظهر" : "Percentage shown"}
          dir="ltr"
          value={values.ui_offer_percent ?? ""}
          onChange={(v) => set("ui_offer_percent", v)}
          hint={ar ? "الرقم ده هو الخصم نفسه: لما تحفظ، كوبون العرض بياخد نفس النسبة (ولو مش موجود بيتعمل). مكان واحد بس تعدّل منه." : "This number is the discount itself: on save, the offer coupon takes the same percentage (and is created if missing). One place to edit."}
        />
        <div className="space-y-2 border-t pt-3">
          <p className="text-xs font-black">{ar ? "صورة النافذة (البلوك اللي فوق)" : "Popup image (the block at the top)"}</p>
          <div className="flex items-center gap-3">
            <div className="h-16 w-24 shrink-0 overflow-hidden rounded border bg-neutral-100"
              style={(values.ui_offer_image ?? "")
                ? { backgroundImage: `url("${values.ui_offer_image}")`, backgroundSize: "cover", backgroundPosition: "center" }
                : undefined} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] text-neutral-500" dir="ltr">
                {(values.ui_offer_image ?? "") || (ar ? "مفيش صورة — البلوك الحالي زي ما هو" : "No image — the current block stays as it is")}
              </p>
            </div>
            <label className={`btn btn-outline cursor-pointer py-1 text-xs ${offerImgBusy ? "opacity-50" : ""}`}>
              {offerImgBusy ? "…" : (ar ? "ارفع صورة" : "Upload")}
              <input type="file" accept="image/*" className="hidden" disabled={offerImgBusy}
                onChange={(e) => uploadOfferImage(e.target.files?.[0])} />
            </label>
            {(values.ui_offer_image ?? "") && (
              <button type="button" className="text-xs text-red-700" disabled={offerImgBusy}
                onClick={() => set("ui_offer_image", "")}>{ar ? "شيل" : "Remove"}</button>
            )}
          </div>
          <Field label={ar ? "لينك الصورة" : "Image URL"} dir="ltr" value={values.ui_offer_image ?? ""}
            onChange={(v) => set("ui_offer_image", v)}
            hint={ar ? "نفس صندوق صور الهيرو. سيبه فاضي والبلوك يفضل زي ما هو." : "Same storage as the hero banners. Leave empty to keep the current block."} />
          {offerImgError && <p className="text-xs text-red-700">{offerImgError}</p>}
        </div>
      </Card>

      {needsSql.length > 0 && (
        <Banner>
          {ar
            ? `باقي الإعدادات اتحفظت. عشان تحفظ المفاتيح الجديدة كمان، شغّل ملف ${needsSql.join(" و")} مرة واحدة في Supabase.`
            : `The rest saved. To save the new keys too, run ${needsSql.join(" and ")} once in Supabase.`}
        </Banner>
      )}
      {error && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{error}</p>}
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" onClick={save} disabled={busy || slideBusy.size > 0 || offerImgBusy || imgBusy.size > 0}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
        {saved && <span className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتحفظ" : "Saved"}</span>}
        {saved && couponSynced && <span className="text-xs font-bold text-green-700">{ar ? "وكوبون الخصم بقى بنفس النسبة" : "and the coupon now carries the same percentage"}</span>}
      </div>
    </div>
  );
}

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "الصفحة الرئيسية" : "Home page"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
