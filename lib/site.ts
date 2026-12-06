// Owner-editable site content, read on the server from the storefront views
// (see sql/05_web_admin.sql). Any field the owner leaves empty falls back to the
// brand defaults, so the site never renders blank.
import { brand } from "./brand";
import type { L10n } from "./types";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SCHEMA = brand.data.schema;

type Row = { key: string; value: string };

async function view<T>(path: string): Promise<T[]> {
  if (!URL_ || !KEY) return [];
  try {
    const r = await fetch(`${URL_}/rest/v1/${path}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": SCHEMA },
      next: { revalidate: 30 },
    });
    if (!r.ok) return [];
    return (await r.json()) as T[];
  } catch {
    return [];
  }
}

export type SiteStat = { value: number; decimals: number; suffix: L10n; label: L10n };

export interface SiteContent {
  heroTitle: L10n;
  heroText: L10n;
  announce: L10n;
  stats: SiteStat[];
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
  ctaTitle: L10n;
  ctaText: L10n;
}

const HEX = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i;

function num(v: string | undefined, d: number) {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}

export async function getSiteContent(): Promise<SiteContent> {
  const rows = await view<Row>("storefront_settings?select=key,value");
  const m: Record<string, string> = Object.fromEntries(rows.map((r) => [r.key, r.value ?? ""]));
  const pick = (k: string, d: string) => (m[k] ?? "").trim() || d;

  const stats: SiteStat[] = [];
  for (const i of [1, 2, 3]) {
    const raw = (m[`stat_${i}_value`] ?? "").trim();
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
  for (const k of ["50", "500", "600", "dark", "accent"]) {
    const v = (m[`color_${k}`] ?? "").trim();
    if (HEX.test(v)) colors[k] = v;
  }

  const logoUrl = (m.logo_url ?? "").trim();

  return {
    heroTitle: { ar: pick("hero_title_ar", brand.heroTitle.ar), en: pick("hero_title_en", brand.heroTitle.en) },
    heroText: { ar: pick("hero_text_ar", brand.heroText.ar), en: pick("hero_text_en", brand.heroText.en) },
    announce: { ar: pick("announce_ar", ""), en: pick("announce_en", "") },
    stats,
    logoUrl: /^https?:\/\/\S+$/i.test(logoUrl) || logoUrl.startsWith("/") ? logoUrl : "",
    colors,
    shippingFlat: num(m.shipping_flat, brand.commerce.shippingFlat),
    freeFrom: num(m.free_shipping_from, brand.commerce.freeFrom),
    instapay: (m.instapay_handle ?? "").trim(),
    vodafoneCash: (m.vodafone_cash ?? "").trim(),
    whatsapp: (m.whatsapp ?? "").trim() || brand.whatsapp,
    storeName: { ar: pick("store_name_ar", brand.name.ar), en: pick("store_name_en", brand.name.en) },
    tagline: { ar: pick("tagline_ar", brand.tagline.ar), en: pick("tagline_en", brand.tagline.en) },
    phone: (m.phone ?? "").trim() || brand.phone,
    email: (m.email ?? "").trim() || brand.email,
    instagram: (m.instagram ?? "").trim() || brand.instagram,
    address: { ar: pick("address_ar", brand.address.ar), en: pick("address_en", brand.address.en) },
    hours: { ar: pick("hours_ar", brand.hours.ar), en: pick("hours_en", brand.hours.en) },
    footerNote: { ar: (m.footer_note_ar ?? "").trim(), en: (m.footer_note_en ?? "").trim() },
    trust: [1, 2, 3, 4].map((i) => ({ ar: (m[`trust_${i}_ar`] ?? "").trim(), en: (m[`trust_${i}_en`] ?? "").trim() })),
    ctaTitle: { ar: (m.cta_title_ar ?? "").trim(), en: (m.cta_title_en ?? "").trim() },
    ctaText: { ar: (m.cta_text_ar ?? "").trim(), en: (m.cta_text_en ?? "").trim() },
  };
}

export type PageSlug = "about" | "returns" | "terms";

type PageRow = { slug: string; title_ar: string; title_en: string; body_ar: string; body_en: string };

export async function getSitePage(slug: PageSlug): Promise<{ title: L10n; body: L10n } | null> {
  const rows = await view<PageRow>(`storefront_pages?select=slug,title_ar,title_en,body_ar,body_en&slug=eq.${slug}`);
  const r = rows[0];
  if (!r || (!r.body_ar?.trim() && !r.body_en?.trim())) return null;
  return {
    title: { ar: r.title_ar?.trim() || "", en: r.title_en?.trim() || "" },
    body: { ar: r.body_ar ?? "", en: r.body_en ?? "" },
  };
}
