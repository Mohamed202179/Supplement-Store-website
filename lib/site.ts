// Owner-editable site content, read on the server from the storefront views
// (see sql/05_web_admin.sql and sql/13_web_site_editable.sql). Any field the owner
// leaves empty falls back to the brand defaults, so the site never renders blank.
import { cache } from "react";
import { brand } from "./brand";
import { DEFAULT_BRANCHES, type SiteBranch } from "./branches";
import { defaultLinks, type SiteLink } from "./links";
import { DEFAULT_HOME_SECTIONS, parseHomeSections, type HomeSectionState } from "./homeSections";
import { PAGE_DEFAULTS, type EditablePageSlug } from "./pageDefaults";
import { parseDraftLinks, parseDraftPages } from "./previewDraft";
import { parsePayFlags, type PayFlags } from "./payments";
import { parseHeroCta, type HeroCta } from "./heroCta";
import { isSiteFont, type SiteFont } from "./fonts";
import type { TextOverrides } from "./i18n";
import type { L10n } from "./types";
import { parseReviews, REVIEWS_KEY, type SiteReview } from "./reviews";
import { parseOffer, type SiteOffer } from "./offer";
import { parseBrandLogos, BRAND_LOGOS_KEY } from "./brandLogos";
import { parseDdSlides, DD_SLIDES_KEY, type DdSlideText } from "./ddSlides";
import type { LiveDeal } from "./deal";
import { parseDdCatCards, DD_CAT_CARDS_KEY, type DdCatCard } from "./ddCatCards";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SCHEMA = brand.data.schema;

type Row = { key: string; value: string };

// نتيجة القراءة بتميّز «فشل القراءة» عن «لا إعدادات»: الفشل بيتلوّج بوسم
// واضح ومهلة محددة، بدل ما يتحول لافتراضيات مضللة بصمت. السياسات نفسها
// (شحن/دفع/زوار) ما بتتغيرش هنا — الافتراضيات زي ما هي عند الفشل.
async function view<T>(path: string, ttl = 60): Promise<{ rows: T[]; failed: boolean }> {
  if (!URL_ || !KEY) return { rows: [], failed: false };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`${URL_}/rest/v1/${path}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": SCHEMA },
      next: { revalidate: ttl },
      signal: ctrl.signal,
    });
    if (!r.ok) {
      console.error("[dd-site] settings read failed:", path.split("?")[0], "status", r.status, "; falling back to defaults");
      return { rows: [], failed: true };
    }
    const rows = (await r.json()) as T[];
    return { rows: Array.isArray(rows) ? rows : [], failed: !Array.isArray(rows) };
  } catch (e) {
    console.error("[dd-site] settings read failed:", path.split("?")[0], e instanceof Error ? e.message : "unknown", "; falling back to defaults");
    return { rows: [], failed: true };
  } finally {
    clearTimeout(timer);
  }
}

export type SiteStat = { value: number; decimals: number; suffix: L10n; label: L10n };

// خطوط عربية بتتحمّل مع الموقع نفسه (مفيش أي طلب لجوجل من متصفح الزائر).
export { SITE_FONTS, type SiteFont } from "./fonts";

export interface SiteContent {
  heroTitle: L10n;
  heroText: L10n;
  // الزرار التاني في الهيرو: الاسم والهدف، بيتعدّلوا من شاشة الصفحة الرئيسية.
  heroCta: HeroCta;
  announce: L10n;
  stats: SiteStat[];
  // صور الماركات اللي المالك رفعها من الأدمن: اسم الماركة → لينك الصورة.
  brandLogos: string[];
  // ربط كل لوجو بماركة من الكتالوج (اختياري): اللوجو ← اسم الماركة بالظبط زي ما هو
  // في المنتجات. اللوجو اللي مش مربوط بيفضل زي ما هو من غير لينك.
  brandLogoBrands: Record<string, string>;
  // طرق الدفع المفعّلة (ui_pay_*). مفيش طريقة ظاهرة غير اللي المالك فعّلها.
  pay: PayFlags;
  // الشراء للزوار: مفتوح بس لو guest_checkout=on في الإعدادات العامة؛
  // غياب المفتاح = مقفول (نفس تريجر الطلب في القاعدة).
  guestCheckout: boolean;
  // قراءة الإعدادات فشلت والقيم دي افتراضيات: اللي بيفرض سياسة (طلبات)
  // ما يرفضش على افتراضي، ويسيب الحسم لفحص قاعدة البيانات نفسه.
  settingsFailed: boolean;
  // آراء العملاء اللي المالك بيضيفها من الأدمن. فاضية = القسم ما يظهرش.
  reviews: SiteReview[];
  // عرض الترحيب: كود الخصم ونسبته. من غير كود شغال، النافذة ما بتفتحش.
  offer: SiteOffer;
  // بانرات الهيرو التلاتة: اللي المالك عدّله من الأدمن. الفاضي = النص/الصورة الافتراضية.
  ddSlides: DdSlideText[];
  // العرض الشغال دلوقتي (المنتج + وقت نهايته) اللي شريحة «عرض الأسبوع» بتعرضه.
  // مصدره جدول العروض نفسه اللي بيحدد سعر المنتج والسلة والطلب.
  deals: LiveDeal[];
  // كروت «تسوّق حسب القسم» بترتيبها ومحتواها زي ما المالك حفظها (فاضية = الوضع القديم).
  ddCatCards: DdCatCard[];
  logoUrl: string;
  colors: Record<string, string>;
  shippingFlat: number;
  freeFrom: number;
  instapay: string;
  vodafoneCash: string;
  whatsapp: string;
  // نصوص وبيانات القالب: فاضي = القيمة المدمجة في brands/.
  storeName: L10n;
  tagline: L10n;
  phone: string;
  email: string;
  instagram: string;
  address: L10n;
  hours: L10n;
  footerNote: L10n;
  trust: L10n[];
  // الجمل الأربعة اللي فوق الفوتر (غير الجملة اللي تحت الهيرو): مفتاح لكل سطر.
  footerTrust: L10n[];
  ctaTitle: L10n;
  ctaText: L10n;
  // النصوص اللي المالك عدّلها من شاشة «نصوص الموقع» (مفتاح القاموس ← عربي/إنجليزي).
  texts: TextOverrides;
  fontFamily: SiteFont;
  homeSections: HomeSectionState[];
}

const HEX = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i;

// الجملة اللي المالك طلب كتابتها كده بالحرف. بتتظبط هي بس، ومقارنة من غير حساسية
// لحالة الحروف، فلو كتب عنوان تاني في الأدمن بيظهر زي ما كتبه.
const HERO_EN_CAPS = "Your Daily Dose Of Strength";
const heroEn = (s: string) => (s.trim().toLowerCase() === HERO_EN_CAPS.toLowerCase() ? HERO_EN_CAPS : s);

function num(v: string | undefined, d: number) {
  // أرقام عربية وفواصل آلاف بتتقرا زي ما المالك كتبها، وقيمة سالبة
  // ما تتعرضش كخصم من الإجمالي — بترجع للافتراضي (صفر = غير مضبوط).
  const clean = String(v ?? "")
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
    .replace(/٫/g, ".")
    .replace(/[\s,٬]/g, "");
  const n = Number(clean);
  return clean !== "" && Number.isFinite(n) && n >= 0 ? n : d;
}

// preview: مسودة المالك اللي لسه ما اتحفظتش (شاشة الأدمن ← معاينة). بتتحط فوق
// القيم المحفوظة في الذاكرة بس — مفيش أي كتابة في القاعدة ومفيش أي تأثير على
// الزوار، لأن اللي بيبعتها هو طلب المعاينة لوحده.

// ربط اللوجوهات بالماركات: { "رابط اللوجو": "اسم الماركة" }. أي مدخل مش نص بيتشال،
// وأي رابط مش في قايمة اللوجوهات الحالية بيتجاهل عند العرض.
const BRAND_LOGO_BRANDS_KEY = "ui_brand_logo_brands";
function parseBrandLogoBrands(raw: string | undefined): Record<string, string> {
  const text = (raw ?? "").trim();
  if (!text) return {};
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof k === "string" && typeof v === "string" && k.trim() && v.trim()) out[k] = v.trim();
    }
    return out;
  } catch {
    return {};
  }
}

// معاينة محلية بس: نهاية عرض تجريبي ثابتة على مستوى السيرفر (مش بتتحسب مع كل طلب)
// عشان العدّاد يبقى له وقت حقيقي. مش بتشتغل في الإنتاج.
const DEMO_DEAL_ENDS = new Date(Date.now() + 6 * 86400000).toISOString();
// معاينة محلية بس: ٣ عروض وهمية عشان يبان تبديل المنتجات، وواحد منهم بيخلص
// بعد ٩٠ ثانية عشان يبان إن شريحته بتخرج من الدوران لوحدها.
const DEMO_DEALS: LiveDeal[] = [
  { productId: "whey-protein-gold-5lb", endsAt: DEMO_DEAL_ENDS },
  { productId: "casein-night-4lb", endsAt: new Date(Date.now() + 2 * 86400000).toISOString() },
  { productId: "pre-workout-blast", endsAt: new Date(Date.now() + 3600 * 1000).toISOString() },
];

// آخر الأسبوع بتوقيت القاهرة: السبت الجاي ٠٠:٠٠ (الأسبوع بيبدأ السبت).
function cairoWeekEnd(now: Date = new Date()): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const d = new Date(today + "T00:00:00Z");
  const dow = d.getUTCDay(); // ٦ = السبت
  const add = dow === 6 ? 7 : 6 - dow;
  const day = new Date(d.getTime() + add * 86400000).toISOString().slice(0, 10);
  // ٠٠:٠٠ بتوقيت القاهرة لليوم ده بالظبط (مش ٠٠:٠٠ UTC): بنظبط الفرق بين
  // توقيت القاهرة وUTC في اللحظة دي، عشان التوقيت الصيفي يتعامل صح.
  const target = Date.parse(day + "T00:00:00Z"); // ٠٠:٠٠ كأنها UTC
  const offsetAt = (t: number) => {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(t));
    const g = (k: string) => Number(parts.find((x) => x.type === k)?.value ?? 0);
    return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour") % 24, g("minute"), g("second")) - t;
  };
  let ts = target - offsetAt(target);
  const again = target - offsetAt(ts);
  if (again !== ts) ts = again;
  return new Date(ts).toISOString();
}

export const getSiteContent = cache(async (preview?: Record<string, string> | null): Promise<SiteContent> => {
  const [{ rows, failed: settingsFailed }, { rows: dealRows }] = await Promise.all([
    view<Row>("storefront_settings?select=key,value"),
    // العرض الشغال دلوقتي من جدول العروض (sql/35_web_deal.sql). كاش ١٠ ثواني عشان
    // الشريحة تقلب على العرض اللي بعده قريب من الصفر، من غير ما الصفحة كلها تبقى ديناميك.
    view<{ product_id: string; ends_at: string | null }>("storefront_deal?select=product_id,ends_at&order=ends_at.asc.nullslast&limit=30", 60),
  ]);
  // كل عرض بيخلص آخر الأسبوع (السبت ٠٠:٠٠ بتوقيت القاهرة). sql/37 بيثبّت التاريخ ده
  // في القاعدة نفسها (فالخصم والسعر بيقفوا معاه)؛ الحساب هنا ضمان إن الشريحة
  // والعدّاد بيعرضوا نفس اللحظة حتى قبل ما الملف يتشغّل، وأي عرض فات ميعاده مش بيتعرض.
  const weekEnd = cairoWeekEnd();
  const weekEndMs = Date.parse(weekEnd);
  let deals: LiveDeal[] = dealRows
    .filter((d) => d && d.product_id)
    .map((d) => {
      const end = d.ends_at ? Date.parse(d.ends_at) : NaN;
      const at = Number.isFinite(end) ? Math.min(end, weekEndMs) : weekEndMs;
      return { productId: d.product_id, endsAt: new Date(at).toISOString() };
    })
    .filter((d) => Date.parse(d.endsAt as string) > Date.now());
  // معاينة محلية بس: مفيش قاعدة بيانات + DD_DEMO_OFFER=1 = عرض تجريبي عشان الشريحة
  // تبان في البريفيو. المتغير مش موجود في الإنتاج فالسطر ده مش بيتنفذ خالص.
  if (!deals.length && !URL_ && process.env.DD_DEMO_OFFER === "1") {
    deals = DEMO_DEALS;
  }
  const m: Record<string, string> = Object.fromEntries(rows.map((r) => [r.key, r.value ?? ""]));
  if (preview) for (const [k, v] of Object.entries(preview)) if (typeof v === "string") m[k] = v;

  const pick = (k: string, d: string) => (m[k] ?? "").trim() || d;

  const stats: SiteStat[] = [];
  for (const i of [1, 2, 3]) {
    const raw = (m[`stat_${i}_value`] ?? "").trim().replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0)).replace(/٫/g, ".");
    if (!raw) continue; // an empty figure drops it from the page
    const value = Number(raw);
    if (!Number.isFinite(value)) continue;
    stats.push({
      value,
      decimals: (raw.split(".")[1] ?? "").length,
      suffix: { ar: m[`stat_${i}_suffix_ar`] ?? "", en: m[`stat_${i}_suffix_en`] ?? "" },
      label: { ar: m[`stat_${i}_label_ar`] ?? "", en: m[`stat_${i}_label_en`] ?? "" },
    });
  }

  const colors: Record<string, string> = {};
  // كل مفاتيح الباليت التمانية: الخمسة الأساسية + الأغمق (خلفية الهيرو)
  // + الغامق للنص + حلقة التركيز. الفاضي بيرجع للقيمة في brands/<slug>.ts.
  for (const k of ["50", "100", "500", "600", "700", "dark", "darker", "accent"]) {
    const v = (m[`color_${k}`] ?? "").trim();
    if (HEX.test(v)) colors[k] = v;
  }

  const logoUrl = (m.logo_url ?? "").trim();

  // مفاتيح النصوص بتيجي بصيغة ui_<مفتاح>_<لغة>.
  const texts: TextOverrides = {};
  for (const [k, v] of Object.entries(m)) {
    const hit = /^ui_([a-z0-9_]+)_(ar|en)$/.exec(k);
    if (!hit) continue;
    const value = (v ?? "").trim();
    if (!value) continue;
    texts[hit[1]] = { ...(texts[hit[1]] ?? {}), [hit[2]]: value };
  }

  const font = (m.font_family ?? "").trim() as SiteFont;
  const fontFamily: SiteFont = isSiteFont(font) ? font : "cairo";

  return {
    // جملة الهيرو الإنجليزي: المالك طلب تتكتب بالحرف كده (كل كلمة بحرف كبير).
    // النص المحفوظ في إعداداته لسه بالشكل القديم، فبنظبط الجملة دي بس عند القراءة.
    // أي عنوان تاني يكتبه من الأدمن بيفضل زي ما هو حرفيًا.
    heroTitle: { ar: pick("hero_title_ar", brand.heroTitle.ar), en: heroEn(pick("hero_title_en", brand.heroTitle.en)) },
    heroText: { ar: pick("hero_text_ar", brand.heroText.ar), en: pick("hero_text_en", brand.heroText.en) },
    heroCta: parseHeroCta(m),
    announce: { ar: pick("announce_ar", ""), en: pick("announce_en", "") },
    stats,
    // شريط اللوجوهات: صور بس بالترتيب. مفيش محفوظ = الافتراضية، وقايمة فاضية = مفيش شريط.
    brandLogos: parseBrandLogos(m[BRAND_LOGOS_KEY] ?? m.brand_logos),
    brandLogoBrands: parseBrandLogoBrands(m[BRAND_LOGO_BRANDS_KEY]),
    pay: parsePayFlags(m),
    // غياب المفتاح من view الإعدادات كان بيقرأ «زوار مسموح» رغم قرار المالك
    // بقفلهم، فالزائر يملأ الدفع ويفشل في الآخر. الغياب = مقفول، والفتح
    // الصريح بس هو اللي يفتح (مراجعة شراء/حساب 2026-12-29).
    guestCheckout: false, // قرار محمد: الزوار مقفولين — مش مربوطة بعلم قاعدة البيانات عشان ملحوظة الأدمن تفضل صادقة دايمًا
    // معاينة محلية من غير قاعدة: view بيرجع failed=false فمفيش تغيير سلوك.
    settingsFailed: preview ? false : settingsFailed,
    reviews: parseReviews(m[REVIEWS_KEY] ?? m.reviews),
    offer: parseOffer(m),
    ddSlides: parseDdSlides(m[DD_SLIDES_KEY]),
    deals,
    ddCatCards: parseDdCatCards(m[DD_CAT_CARDS_KEY]),
    logoUrl: /^https?:\/\/\S+$/i.test(logoUrl) || logoUrl.startsWith("/") ? logoUrl : "",
    colors,
    // صفر = المتجر لسه ما حفظش الرقم. مش بنخترع رقم من عندنا، والشاشات بتقول «يتحسب عند الدفع».
    shippingFlat: num(m.shipping_flat, 0),
    freeFrom: num(m.free_shipping_from, 0),
    instapay: (m.instapay_handle ?? "").trim(),
    vodafoneCash: (m.vodafone_cash ?? "").trim(),
    // بيانات التواصل الفاضية بتفضل فاضية وتتخفى روابطها، بدل ما ترجع
    // لقيم شكلية في brands/ (رقم أصفار وإيميل .example) العميل يكلّمها.
    whatsapp: (m.whatsapp ?? "").trim(),
    storeName: { ar: pick("store_name_ar", brand.name.ar), en: pick("store_name_en", brand.name.en) },
    tagline: { ar: pick("tagline_ar", brand.tagline.ar), en: pick("tagline_en", brand.tagline.en) },
    // لو المالك حافظ رقم واتساب بس، رقم التليفون ياخده بدل رقم الشكل الافتراضي —
    // عشان الصفحة ما تعرضش رقم قديم أو وهمي جنب رقم واتساب الصح.
    phone: (m.phone ?? "").trim() || (m.whatsapp ?? "").trim(),
    email: (m.email ?? "").trim(),
    instagram: (m.instagram ?? "").trim(),
    address: { ar: pick("address_ar", brand.address.ar), en: pick("address_en", brand.address.en) },
    hours: { ar: pick("hours_ar", brand.hours.ar), en: pick("hours_en", brand.hours.en) },
    footerNote: { ar: (m.footer_note_ar ?? "").trim(), en: (m.footer_note_en ?? "").trim() },
    trust: [1, 2, 3, 4].map((i) => ({ ar: (m[`trust_${i}_ar`] ?? "").trim(), en: (m[`trust_${i}_en`] ?? "").trim() })),
    footerTrust: [1, 2, 3, 4].map((i) => ({ ar: (m[`footer_trust_${i}_ar`] ?? "").trim(), en: (m[`footer_trust_${i}_en`] ?? "").trim() })),
    ctaTitle: { ar: (m.cta_title_ar ?? "").trim(), en: (m.cta_title_en ?? "").trim() },
    ctaText: { ar: (m.cta_text_ar ?? "").trim(), en: (m.cta_text_en ?? "").trim() },
    texts,
    fontFamily,
    homeSections: parseHomeSections(m.home_sections) ?? DEFAULT_HOME_SECTIONS,
  };
});

export type PageSlug = EditablePageSlug;

type PageRow = { slug: string; title_ar: string; title_en: string; body_ar: string; body_en: string };

// صفحة قابلة للتعديل: لو الصف مش موجود في قاعدة البيانات (أو لسه ملف الـ SQL ما اتشغّلش)
// بترجع النص الافتراضي المدمج، فالموقع بيفضل زي ما هو.
export async function getSitePage(slug: PageSlug, draft?: Record<string, string> | null): Promise<{ title: L10n; body: L10n } | null> {
  const { rows } = await view<PageRow>(`storefront_pages?select=slug,title_ar,title_en,body_ar,body_en&slug=eq.${slug}`);
  // مسودة المعاينة بتغلب المحفوظ، وبس جوه /preview (الكوكي متسابة على المسار ده).
  const drafted = parseDraftPages(draft)?.[slug];
  const r = drafted ? { slug, ...drafted } : rows[0];
  const fallback = PAGE_DEFAULTS[slug] ?? null;
  if (!r) return fallback;
  // الرجوع للافتراضي لكل لغة لوحدها: صفحة مكتوبة بلغة واحدة ما تظهرش
  // فاضية في اللغة التانية رغم وجود نص افتراضي لها.
  const body = {
    ar: (r.body_ar ?? "").trim() ? r.body_ar : fallback?.body.ar ?? "",
    en: (r.body_en ?? "").trim() ? r.body_en : fallback?.body.en ?? "",
  };
  return {
    title: { ar: r.title_ar?.trim() || fallback?.title.ar || "", en: r.title_en?.trim() || fallback?.title.en || "" },
    body,
  };
}

// لينكات الهيدر والفوتر من الجدول، ولو لسه مفيش صفوف بترجع نفس اللينكات الحالية.
export async function getSiteLinks(draft?: Record<string, string> | null): Promise<{ header: SiteLink[]; footer: SiteLink[] }> {
  // كل الصفوف من غير فلتر visible: إخفاء كل روابط قسم لازم يبقى إخفاء
  // فعلي، مش صفر نتائج يرجّع الافتراضي كأن المالك ما خبّاش حاجة.
  const { rows } = await view<SiteLink>(
    "storefront_links?select=id,kind,grp,label_ar,label_en,target_type,target,category_limit,sort,visible&order=sort.asc",
  );
  const header = rows.filter((r) => r.kind === "header");
  const footer = rows.filter((r) => r.kind === "footer");
  // صفحة الفروع اتشالت (المالك: مفيش فروع دلوقتي)، فأي لينك محفوظ بيشاور عليها
  // بيتشال وقت العرض — كده مفيش لينك ميت حتى لو الصف لسه في قاعدة البيانات.
  const alive = (r: SiteLink) => r.visible !== false && !(r.target_type === "page" && r.target === "stores");
  const base = {
    header: (header.length > 0 ? header : defaultLinks("header")).filter(alive),
    footer: (footer.length > 0 ? footer : defaultLinks("footer")).filter(alive),
  };
  // مسودة المعاينة: نفس شكل الصفوف المحفوظة، بس باللي المالك شايفه في الشاشة دلوقتي.
  const drafted = parseDraftLinks(draft);
  if (!drafted) return base;
  return {
    header: drafted.header ? (drafted.header as SiteLink[]).filter(alive) : base.header,
    footer: drafted.footer ? (drafted.footer as SiteLink[]).filter(alive) : base.footer,
  };
}

// صور بلاطات «تسوّق حسب القسم»: قسم من غير صورة بيرجع مش موجود في الماب،
// والموقع بيرسم التدرّج اللوني بتاعه زي ما هو.
export async function getCategoryImages(): Promise<Record<string, string>> {
  const { rows } = await view<{ category_id: string; image_url: string }>(
    "storefront_category_images?select=category_id,image_url",
  );
  const out: Record<string, string> = {};
  for (const r of rows) if ((r.image_url ?? "").trim()) out[r.category_id] = r.image_url.trim();
  return out;
}

export async function getSiteBranches(): Promise<SiteBranch[]> {
  const { rows } = await view<SiteBranch>(
    "storefront_branches?select=id,name_ar,name_en,city_ar,city_en,address_ar,address_en,phone,hours_ar,hours_en,map_url,sort,visible&visible=is.true&order=sort.asc",
  );
  return rows.length > 0 ? rows : DEFAULT_BRANCHES;
}
