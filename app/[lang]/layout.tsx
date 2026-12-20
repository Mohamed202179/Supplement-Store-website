import "../globals.css";
import "../dd-skin.css";
import "../dd-type.css";
import "../dd-bundles.css";
import "../dd-home.css";
import "../dd-dock.css";
import "../dd-reviews.css";
import "../dd-accordion.css";
import "../dd-offer.css";
import type { Metadata } from "next";
import { Cairo, Tajawal, Almarai, IBM_Plex_Sans_Arabic, Poppins } from "next/font/google";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import Footer from "@/components/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";
import SwRegister from "@/components/SwRegister";
import { brand, brandCssVars, type StoreBrand } from "@/lib/brand";
import { getSiteContent, getSiteLinks, SITE_FONTS } from "@/lib/site";
import { resolveLinks } from "@/lib/links";
import { hasBundles } from "@/lib/pricing";
import { store } from "@/lib/data";
import { CatalogProvider } from "@/components/CatalogProvider";
import { AdminModeProvider } from "@/components/AdminModeProvider";
import { TextProvider } from "@/components/TextProvider";
import { SettingsProvider } from "@/components/SettingsProvider";
import AdminBar from "@/components/AdminBar";
import { isLang, tr } from "@/lib/i18n";
import { fillShippingNumbers } from "@/lib/shipping";
import { t } from "@/lib/format";

// الخطوط كلها بتتحمّل مع البناء وبتتقدم من نفس الموقع: مفيش أي طلب لجوجل من متصفح الزائر.
// المالك بيختار واحد منهم من شاشة «الخط»، والاختيار بيتحوّل لمتغير --font-app.
// كل ملف preload بيتحمّل في كل صفحة حتى لو الخط مش مستخدم، فبنعمل preload
// للخط المستخدم بس. Cairo لسه متاح كاختيار في شاشة «الخط» (وهو الافتراضي لو
// مفيش اختيار)، فبنسيبه بيتبني مع الموقع لكن من غير تحميل مسبق.
const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo", display: "swap" });
// Poppins: القالب بيستخدمه لأسماء البراندات اللاتينية بس (شريط البراندات).
const poppins = Poppins({ subsets: ["latin"], weight: ["800"], variable: "--font-poppins", display: "swap", preload: false });
// باقي الخطوط بتتحمّل بس لو المالك اختارها من شاشة «الخط»، فمش بنعملها preload.
const tajawal = Tajawal({ subsets: ["arabic"], weight: ["400", "500", "700", "800"], variable: "--font-tajawal", display: "swap", preload: false });
const almarai = Almarai({ subsets: ["arabic"], weight: ["400", "700", "800"], variable: "--font-almarai", display: "swap", preload: false });
// IBM Plex Sans Arabic هو الخط المستخدم فعلاً على المتجر دلوقتي، فبنجمّع عليه
// الـpreload: ملفين بس (عربي + لاتيني) بيتحموا بدري.
const plexArabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "700"], variable: "--font-plex-arabic", display: "swap" });
const fontVars = `${cairo.variable} ${tajawal.variable} ${almarai.variable} ${plexArabic.variable} ${poppins.variable}`;

export function generateStaticParams() { return [{ lang: "ar" }, { lang: "en" }]; }
// Brand artwork for the tab and the home screen. Brands without logo files keep the browser default.
const headExtras: Partial<Metadata> = brand.logo ? {
  icons: {
    icon: [
      { url: brand.logo.favicon, sizes: "any" },
      { url: brand.logo.icon192, type: "image/png", sizes: "192x192" },
      { url: brand.logo.icon512, type: "image/png", sizes: "512x512" },
    ],
    shortcut: [brand.logo.favicon],
    apple: [{ url: brand.logo.apple, type: "image/png", sizes: "180x180" }],
  },
  other: { "theme-color": brand.palette.darker },
} : {};
// اسم المتجر والوصف في تاب المتصفح بيجوا من نفس الإعدادات اللي المالك بيعدّلها.
export async function generateMetadata({ params }: { params: { lang: string } }): Promise<Metadata> {
  const lang = isLang(params.lang) ? params.lang : "ar";
  const site = await getSiteContent();
  return {
    title: `${t(site.storeName, lang)} | ${t(site.tagline, lang)}`,
    description: t(site.heroText, lang),
    ...headExtras,
    // ديلي دوز بس: مانيفست + إعدادات تطبيق الويب، عشان الاختصار اللي على شاشة
    // الموبايل يبقى تطبيق ويب حقيقي يفتح على آخر نسخة، مش صفحة محفوظة.
    ...(brand.slug === "daily_dose"
      ? {
          manifest: "/manifest.webmanifest",
          appleWebApp: { capable: true, title: t(site.storeName, lang), statusBarStyle: "default" as const },
        }
      : {}),
  };
}

export default async function RootLayout({ children, params }: { children: React.ReactNode; params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  const [cats, { items }, site, links] = await Promise.all([
    store.getCategories(), store.listProducts({}), getSiteContent(), getSiteLinks(),
  ]);
  // الشريط المتحرك: النص اللي المالك كتبه، وأرقامه ({free} / {flat}) بتتحسب من الإعدادات
  // وقت العرض، فمش ممكن النص يفضل على رقم قديم. لو مفيش نص مكتوب، الافتراضي من lib/i18n.
  const announceSet = Boolean(site.announce.ar.trim() || site.announce.en.trim());
  const announce = {
    ar: fillShippingNumbers(announceSet ? site.announce.ar : tr("announce", "ar"), site, "ar"),
    en: fillShippingNumbers(announceSet ? site.announce.en : tr("announce", "en"), site, "en"),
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
  const headerNav = [
    ...resolveLinks(links.header, lang, cats, site.texts),
    ...(await hasBundles() ? [{ key: "bundles", href: `/${lang}/bundles`, label: lang === "ar" ? "الباكدجات" : "Bundles" }] : []),
  ];
  const footerShop = resolveLinks(links.footer.filter((l) => l.grp !== "pages"), lang, cats, site.texts);
  const footerPages = resolveLinks(links.footer.filter((l) => l.grp === "pages"), lang, cats, site.texts);
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} data-brand={brand.slug} className={fontVars}>
      <head><script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} /><style dangerouslySetInnerHTML={{ __html: cssVars }} /></head>
      <body className="font-sans">
        <CatalogProvider products={items} categories={cats}>
        <TextProvider texts={site.texts}>
        <AdminModeProvider>
        <SettingsProvider value={{ shipping: site.freeFrom > 0 ? { shippingFlat: site.shippingFlat, freeFrom: site.freeFrom } : null, instapay: site.instapay, vodafoneCash: site.vodafoneCash, whatsapp: site.whatsapp, offer: { code: site.offer.code, percent: site.offer.percent } }}>
        <Shell
          lang={lang}
          brand={brandView}
          nav={headerNav}
          footer={<Footer lang={lang} brand={brandView} note={site.footerNote} texts={site.texts} trust={site.footerTrust} shop={footerShop} pages={footerPages} />}
        >{children}</Shell>
        </SettingsProvider>
        <AdminBar />
        </AdminModeProvider>
        </TextProvider>
        </CatalogProvider>
        <WhatsAppButton number={brandView.whatsapp} />
        {brand.slug === "daily_dose" ? <SwRegister /> : null}
      </body>
    </html>
  );
}
