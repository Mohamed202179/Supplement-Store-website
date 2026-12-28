import "../globals.css";
import "../dd-skin.css";
import "../dd-type.css";
import "../dd-bundles.css";
import "../dd-home.css";
import "../dd-dock.css";
import "../dd-reviews.css";
import "../dd-accordion.css";
import "../dd-offer.css";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { brand } from "@/lib/brand";
import { getSiteContent } from "@/lib/site";
import { isLang } from "@/lib/i18n";
import { t, arDisplayText } from "@/lib/format";
import SiteLayout from "@/components/SiteLayout";
import { SITE_URL } from "@/lib/seo";

export function generateStaticParams() { return [{ lang: "ar" }, { lang: "en" }]; }
// كل صفحة في الموقع بتقرا إعدادات المتجر (الشحن، أرقام التواصل، شريط الإعلان…).
// من غير السطر ده الصفحات بتتخزن وقت النشر ومفاتيح المالك الجديدة مش بتوصلها
// غير بعد نشر جديد. دقيقة واحدة كفاية وأرخص من رندر كل زيارة.
export const revalidate = 60;
// viewport-fit=cover شرط عشان env(safe-area-inset-*) تشتغل في نسخة الهوم
// سكرين (standalone): من غيرها الدوك السفلي الثابت ممكن يقع بره الشاشة
// المرئية على iPhone وواتساب مخفي اعتمادًا على وجوده، فيختفي الاتنين.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: brand.palette.darker,
};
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
} : {};
// اسم المتجر والوصف في تاب المتصفح بيجوا من نفس الإعدادات اللي المالك بيعدّلها.
export async function generateMetadata({ params }: { params: { lang: string } }): Promise<Metadata> {
  const lang = isLang(params.lang) ? params.lang : "ar";
  const site = await getSiteContent();
  const title = `${t(site.storeName, lang)} | ${t(site.tagline, lang)}`;
  const description = arDisplayText(t(site.heroText, lang), lang);
  return {
    ...(SITE_URL ? { metadataBase: new URL(SITE_URL) } : {}),
    title,
    description,
    openGraph: {
      type: "website",
      locale: lang === "ar" ? "ar_EG" : "en_US",
      siteName: t(site.storeName, lang),
      title,
      description,
      ...(brand.logo ? { images: [{ url: brand.logo.lockup, alt: t(site.storeName, lang) }] } : {}),
    },
    twitter: { card: "summary_large_image", title, description, ...(brand.logo ? { images: [{ url: brand.logo.lockup, alt: t(site.storeName, lang) }] } : {}) },
    ...headExtras,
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
  return <SiteLayout lang={params.lang}>{children}</SiteLayout>;
}
