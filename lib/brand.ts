// Brand identity for the storefront. Mirrors lib/brand.ts of the POS (same keys and palettes).
// Selected at build time by NEXT_PUBLIC_BRAND (daily_dose | bfit). Unknown value fails the build.
import type { L10n } from "./types";
import { BRANDS } from "../brands";

export interface StoreBrand {
  slug: string; name: L10n; tagline: L10n; heroTitle: L10n; heroText: L10n;
  // Announcement bar text. When the owner sets one in the admin it arrives here; otherwise tr("announce") is used.
  announce?: L10n;
  palette: { 50: string; 100: string; 500: string; 600: string; 700: string; dark: string; darker: string; accent: string };
  // Optional brand artwork (paths under /public). Brands without it fall back to the logoLetter badge.
  logo?: { mark: string; lockup: string; favicon: string; icon192: string; icon512: string; apple: string };
  // اللوجو نفسه مكتوب فيه اسم البراند، فمش بنكرر الاسم جنبه في الهيدر.
  logoHasName?: boolean;
  // الهيدر البديل: مونوجرام أبيض + كلمة ثابتة جنبه، وشريط موبايل مفضّى.
  // البحث واللغة والحساب بينزلوا جوه القائمة بدل ما يزحموا الشريط.
  header?: { mark: string; word: string; compact?: boolean };
  logoLetter: string; whatsapp: string; email: string; phone: string; instagram: string;
  address: L10n; hours: L10n;
  stores: { name: L10n; city: L10n; address: L10n; phone: string }[];
  data: { schema: string };
  // القسم اللي زرار الهيرو التاني بيرجع له لو الهدف المحفوظ بقى مش موجود.
  // فاضي = أول قسم في المتجر. البراند اللي ليه قسم مخصص بيكتبه هنا.
  defaultHeroCategory?: string;
  payment: { methods: ("instapay" | "vodafone_cash" | "cod")[]; instapay: { handle: string }; vodafoneCash: { number: string }; note: L10n };
}

// البراند اللي بيتنشر لما NEXT_PUBLIC_BRAND ما يكونش متظبط في مشروع فيرسل.
// كل مشروع نشر لازم يظبط المتغير ده صريح؛ القيمة دي احتياطي للبناء المحلي بس.
const DEFAULT_BRAND = "daily_dose";

function resolve(): StoreBrand {
  const key = process.env.NEXT_PUBLIC_BRAND || DEFAULT_BRAND;
  const found = BRANDS[key];
  if (!found) throw new Error(`NEXT_PUBLIC_BRAND="${key}" unknown. Allowed: ${Object.keys(BRANDS).join(", ")}`);
  return found;
}
export const brand: StoreBrand = resolve();

export function brandCssVars(): string {
  const p = brand.palette;
  return `:root{--brand-50:${p[50]};--brand-100:${p[100]};--brand-500:${p[500]};--brand-600:${p[600]};--brand-700:${p[700]};--brand-dark:${p.dark};--brand-darker:${p.darker};--brand-accent:${p.accent};}`;
}
