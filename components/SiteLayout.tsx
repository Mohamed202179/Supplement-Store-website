// إطار الموقع الكامل (html + الهيدر + الفوتر + كل الـ providers) في مكان واحد.
// بيستخدمه إطار الموقع العادي، وبيستخدمه إطار المعاينة كمان — الفرق الوحيد إن
// المعاينة بتبعت مسودة المالك اللي لسه ما اتحفظتش (draft) فالصفحة بتترندر بيها.
// مفيش أي كتابة في القاعدة هنا: المسودة عايشة في الكوكيز بتاعة طلب المعاينة بس.
import "../app/globals.css";
import "../app/dd-skin.css";
import "../app/dd-type.css";
import "../app/dd-bundles.css";
import "../app/dd-home.css";
import "../app/dd-dock.css";
import "../app/dd-reviews.css";
import "../app/dd-accordion.css";
import "../app/dd-offer.css";
import { Cairo, Tajawal, Almarai, IBM_Plex_Sans_Arabic, Poppins } from "next/font/google";
import Shell from "@/components/Shell";
import Footer from "@/components/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";
import SwRegister from "@/components/SwRegister";
import MotionGuards from "@/components/MotionGuards";
import { brand, brandCssVars, type StoreBrand } from "@/lib/brand";
import { getSiteContent, getSiteLinks, SITE_FONTS } from "@/lib/site";
import { fixPaymentWording } from "@/lib/paymentWording";
import { resolveLinks } from "@/lib/links";
import { hasBundles } from "@/lib/pricing";
import { store } from "@/lib/data";
import { CatalogProvider } from "@/components/CatalogProvider";
import { AdminModeProvider } from "@/components/AdminModeProvider";
import { TextProvider } from "@/components/TextProvider";
import { SettingsProvider } from "@/components/SettingsProvider";
import AdminBar from "@/components/AdminBar";
import { tr } from "@/lib/i18n";
import { fillShippingNumbers, fixFreeShippingWording } from "@/lib/shipping";
import type { Lang, Product } from "@/lib/types";

const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo", display: "swap" });
const poppins = Poppins({ subsets: ["latin"], weight: ["800"], variable: "--font-poppins", display: "swap", preload: false });
const tajawal = Tajawal({ subsets: ["arabic"], weight: ["400", "500", "700", "800"], variable: "--font-tajawal", display: "swap", preload: false });
const almarai = Almarai({ subsets: ["arabic"], weight: ["400", "700", "800"], variable: "--font-almarai", display: "swap", preload: false });
const plexArabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "700"], variable: "--font-plex-arabic", display: "swap", preload: false });
// ديلي دوز Cairo بس في صفحات العميل؛ البدائل بتتعرّف في شاشة خط الأدمن
// (AltFontVars) فعيناتها شغالة. باقي البراندات زي ما هي.
const fontVars = brand.slug === "daily_dose"
  ? cairo.variable
  : `${cairo.variable} ${tajawal.variable} ${almarai.variable} ${plexArabic.variable} ${poppins.variable}`;

export default async function SiteLayout({ lang, draft, preview = false, children }: { lang: Lang; draft?: Record<string, string> | null; preview?: boolean; children: React.ReactNode }) {
  const [cats, { items: fullItems }, site, links] = await Promise.all([
    store.getCategories(), store.listProducts({}), getSiteContent(draft), getSiteLinks(draft),
  ]);
  // نسخة المتصفح من الكتالوج للبحث والفلاتر والسلة بس: النصوص الطويلة
  // (وصف/فوائد/مكونات/استخدام/تحذيرات) والجاليري المكرر ما بيتبعتوش في
  // كل صفحة — صفحة المنتج بتجيب المحتوى الكامل من السيرفر زي ما هي.
  // الأسعار والمخزون والأنواع والصور الأساسية زي ما هي بالحرف.
  // تقليم إضافي (continue20): الحقول الفاضية/الصفرية والاسم المكرر
  // حرفيًا بين اللغتين ما بيتبعتوش؛ CatalogProvider بيعيد الافتراضيات.
  // حذف المفاتيح فعليًا بدل undefined: undefined بتتسلسل $undefined في
  // RSC لكل منتج في كل صفحة (continue21). CatalogProvider بيعيد الافتراضيات.
  const items = fullItems.map((p) => {
    const { description, benefits, ingredients, usage, warnings, goalsText, images, variantOwn, facts, ...rest } = p as typeof p & Record<string, unknown>;
    void description; void benefits; void ingredients; void usage; void warnings; void goalsText; void images; void variantOwn; void facts;
    return {
    ...rest,
    name: p.name.ar === p.name.en ? { ar: "", en: p.name.en } : p.name,
    // facts بتاعة المنتج وأنواعه ما بيقراهاش المتصفح من الكتالوج (قارئها
    // الوحيد ProductFacts وبيستلم المنتج كامل من صفحة المنتج السيرفر)،
    // وvariantImages المتصفح بيحتاج أول صورة لكل نوع بس (variantCards/
    // variantPick) — الباقي كان بيتنقل في payload كل صفحة على الفاضي.
    variants: p.variants.map((v) => { const { facts: _f, ...vr } = v as typeof v & Record<string, unknown>; void _f; return vr; }),
    ...(p.variantImages ? { variantImages: Object.fromEntries(Object.entries(p.variantImages).map(([k, arr]) => [k, arr.slice(0, 1)])) } : {}),
    ...(p.rating ? { rating: p.rating } : {}),
    ...(p.reviews ? { reviews: p.reviews } : {}),
    ...(p.sold ? { sold: p.sold } : {}),
    ...(p.goals.length ? { goals: p.goals } : {}),
    };
  }) as unknown as Product[];
  // الشريط المتحرك: النص اللي المالك كتبه، وأرقامه ({free} / {flat}) بتتحسب من الإعدادات
  // وقت العرض، فمش ممكن النص يفضل على رقم قديم. لو مفيش نص مكتوب، الافتراضي من lib/i18n.
  // شريط الإعلان لكل لغة لوحدها: لغة مكتوبة ولغة فاضية ما تسيبش الشريط
  // فراغًا متحركًا في اللغة الفاضية.
  const announce = {
    ar: fixFreeShippingWording(fixPaymentWording(fillShippingNumbers(site.announce.ar.trim() ? site.announce.ar : tr("announce", "ar"), site, "ar"), "ar"), "ar"),
    en: fixFreeShippingWording(fixPaymentWording(fillShippingNumbers(site.announce.en.trim() ? site.announce.en : tr("announce", "en"), site, "en"), "en"), "en"),
  };
  // What the owner set in the admin overrides the build-time brand; anything he left empty keeps the default.
  const brandView: StoreBrand = {
    ...brand,
    whatsapp: site.whatsapp,
    name: site.storeName,
    tagline: site.tagline,
    phone: site.phone,
    email: site.email,
    instagram: site.instagram,
    address: site.address,
    hours: site.hours,
    announce,
    heroTitle: site.heroTitle,
    heroText: site.heroText,
    logo: site.logoUrl
      ? { ...(brand.logo ?? { favicon: "", icon192: "", icon512: "", apple: "", lockup: site.logoUrl }), mark: site.logoUrl, lockup: site.logoUrl }
      : brand.logo,
  };
  const colorVars = Object.entries(site.colors).map(([k, v]) => `--brand-${k}:${v};`).join("");
  // براند ديلي دوز بيستخدم خطوط القالب الجديد (Cairo)، باقي البراندات زي ما هي.
  const fontVar = brand.slug === "daily_dose"
    ? "--font-cairo"
    : (SITE_FONTS.find((f) => f.id === site.fontFamily)?.cssVar ?? "--font-cairo");
  const cssVars = brandCssVars() + (colorVars ? `:root{${colorVars}}` : "") + `:root{--font-app:var(${fontVar});}`;
  // لينك الباكدجات في الهيدر بيظهر لما يكون فيه باكدجات منشورة بس (مفيش صف في web_links).
  // الباكدجات تاني رابط مش آخر واحد: الهيدر بيعرض أول ٧، فكونها آخر
  // القائمة كان بيخليها أول رابط يختفي بصمت على الديسكتوب (continue20).
  const headerLinks = resolveLinks(links.header, lang, cats, site.texts);
  const headerNav = [
    ...headerLinks.slice(0, 1),
    ...(await hasBundles() ? [{ key: "bundles", href: `/${lang}/bundles`, label: lang === "ar" ? "الباكدجات" : "Bundles" }] : []),
    ...headerLinks.slice(1),
  ];
  // أصل تخزين الصور: اتصال مبكر عشان أول صورة (الهيرو) ما تستناش DNS+TLS.
  const storageOrigin = (() => { try { return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : ""; } catch { return ""; } })();
  // أصل صورة الهيرو الفعلية (صورة المالك أو الافتراضية Pexels): اتصال مبكر
  // له هو بس. Unsplash صور أهداف تحت الطية وكسولة، فdns-prefetch يكفيها —
  // preconnect كامل لها على كل صفحة (دفع/منتج) كان اتصالًا مهدورًا.
  const heroOrigin = (() => {
    const img = (site.ddSlides?.[0]?.img || "").trim() || "https://images.pexels.com";
    try { const o = new URL(img).origin; return o && o !== storageOrigin ? o : ""; } catch { return ""; }
  })();
  const footerShop = resolveLinks(links.footer.filter((l) => l.grp !== "pages"), lang, cats, site.texts);
  const footerPages = resolveLinks(links.footer.filter((l) => l.grp === "pages"), lang, cats, site.texts);
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} data-brand={brand.slug} className={fontVars}>
      <head>{storageOrigin ? <link rel="preconnect" href={storageOrigin} crossOrigin="anonymous" /> : null}{heroOrigin ? <link rel="preconnect" href={heroOrigin} crossOrigin="anonymous" /> : null}<link rel="dns-prefetch" href="https://images.unsplash.com" /><script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} /><style dangerouslySetInnerHTML={{ __html: cssVars }} /></head>
      <body className="font-sans">
        <a href="#main" className="skip-link">{lang === "ar" ? "تخطي للمحتوى" : "Skip to content"}</a>
        <CatalogProvider products={items} categories={cats}>
        <TextProvider texts={site.texts}>
        <AdminModeProvider forceCustomer={preview}>
        <SettingsProvider value={{ shipping: site.freeFrom > 0 ? { shippingFlat: site.shippingFlat, freeFrom: site.freeFrom } : null, instapay: site.instapay, vodafoneCash: site.vodafoneCash, whatsapp: site.whatsapp, pay: site.pay, guestCheckout: site.guestCheckout, offer: { code: "", percent: site.offer.percent } }}>
        <Shell
          lang={lang}
          brand={brandView}
          nav={headerNav}
          footer={<Footer lang={lang} brand={brandView} note={site.footerNote} texts={site.texts} trust={site.footerTrust} shop={footerShop} pages={footerPages} />}
        >{children}</Shell>
        </SettingsProvider>
        {preview ? null : <AdminBar />}
        </AdminModeProvider>
        </TextProvider>
        </CatalogProvider>
        <WhatsAppButton number={brandView.whatsapp} lang={lang} />
        {brand.slug === "daily_dose" ? <SwRegister /> : null}
        <MotionGuards />
      </body>
    </html>
  );
}
