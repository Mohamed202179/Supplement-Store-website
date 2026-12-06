import "../globals.css";
import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import Footer from "@/components/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";
import { brand, brandCssVars, type StoreBrand } from "@/lib/brand";
import { getSiteContent } from "@/lib/site";
import { store } from "@/lib/data";
import { CatalogProvider } from "@/components/CatalogProvider";
import { AdminModeProvider } from "@/components/AdminModeProvider";
import AdminBar from "@/components/AdminBar";
import { isLang } from "@/lib/i18n";
import { t } from "@/lib/format";

const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo", display: "swap" });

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
export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const lang = isLang(params.lang) ? params.lang : "ar";
  return { title: `${t(brand.name, lang)} | ${t(brand.tagline, lang)}`, description: t(brand.heroText, lang), ...headExtras };
}

export default async function RootLayout({ children, params }: { children: React.ReactNode; params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  const [cats, { items }, site] = await Promise.all([store.getCategories(), store.listProducts({}), getSiteContent()]);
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
    announce: site.announce.ar || site.announce.en ? site.announce : undefined,
    heroTitle: site.heroTitle,
    heroText: site.heroText,
    logo: site.logoUrl
      ? { ...(brand.logo ?? { favicon: "", icon192: "", icon512: "", apple: "", lockup: site.logoUrl }), mark: site.logoUrl, lockup: site.logoUrl }
      : brand.logo,
  };
  const colorVars = Object.entries(site.colors).map(([k, v]) => `--brand-${k}:${v};`).join("");
  const cssVars = brandCssVars() + (colorVars ? `:root{${colorVars}}` : "");
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className={cairo.variable}>
      <head><script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} /><style dangerouslySetInnerHTML={{ __html: cssVars }} /></head>
      <body className="font-sans">
        <CatalogProvider products={items} categories={cats}>
        <AdminModeProvider>
        <Shell lang={lang} brand={brandView} cats={cats} footer={<Footer lang={lang} brand={brandView} cats={cats} note={site.footerNote} />}>{children}</Shell>
        <AdminBar />
        </AdminModeProvider>
        </CatalogProvider>
        <WhatsAppButton number={brandView.whatsapp} />
      </body>
    </html>
  );
}
