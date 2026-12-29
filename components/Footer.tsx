import Link from "next/link";
import { Instagram, MessageCircle, Mail, Phone } from "lucide-react";
import { makeTr, type TextOverrides } from "@/lib/i18n";
import { arDigits, t } from "@/lib/format";
import type { Lang, L10n } from "@/lib/types";
import type { StoreBrand } from "@/lib/brand";
import type { ResolvedLink } from "@/lib/links";
import EditChip from "./EditChip";
import { waLink } from "@/lib/whatsapp";
import LangSwitch from "./LangSwitch";

export default function Footer({
  lang, brand, note, texts, trust, shop, pages,
}: {
  lang: Lang; brand: StoreBrand; note?: L10n; texts?: TextOverrides; trust?: L10n[]; shop: ResolvedLink[]; pages: ResolvedLink[];
}) {
  const tr = makeTr(texts);
  const igHandle = String(brand.instagram ?? "").trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/\/$/, "");
  const wa = waLink(brand.whatsapp);
  const col = "text-sm text-white/70 [&_a]:flex [&_a]:min-h-11 [&_a]:items-center";
  return (
    <footer className="mt-20 bg-brand-darker text-white md:pb-24">
      {/* شريط المزايا الأربعة اللي كان فوق الفوتر: اتشال على ديلي دوز بطلب المالك.
          باقي البراندات زي ما هي، والفوتر نفسه (اللوجو واللينكات وكل اللي تحته) ما اتلمسش. */}
      {brand.slug !== "daily_dose" ? (
        <div className="border-b border-white/10">
          <div className="container-x grid grid-cols-2 gap-4 py-6 text-sm font-bold md:grid-cols-4">
            {(["trust1", "trust2", "trust3", "trust4"] as const).map((k, i) => (
              <div key={k} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-brand-accent" />{t(trust?.[i] ?? { ar: "", en: "" }, lang) || tr(k, lang)}</div>
            ))}
            <div className="col-span-2 md:col-span-4"><EditChip to="template" label={lang === "ar" ? "تعديل الجمل دي" : "Edit these"} /></div>
          </div>
        </div>
      ) : null}
      <div className="container-x grid gap-8 py-10 md:grid-cols-4">
        <div>
          {brand.logo
            ? <img src={brand.logo.lockup} alt={t(brand.name, lang)} width={91} height={80} loading="lazy" decoding="async" className="mb-3 h-20 w-auto" />
            : <div className="mb-3 flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-accent font-black text-black">{brand.logoLetter}</span><b className="text-lg">{t(brand.name, lang)}</b></div>}
          <p className="text-sm text-white/70">{t(brand.tagline, lang)}</p>
          <div className="mt-2"><EditChip to="template" label={lang === "ar" ? "تعديل بيانات المتجر" : "Edit store details"} /></div>
          <div className="mt-4 flex gap-3">
            {igHandle && <a aria-label={lang === "ar" ? "إنستجرام ديلي دوز" : "Daily Dose on Instagram"} href={`https://instagram.com/${igHandle}`} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white/10 p-[13px] hover:bg-white/20"><Instagram size={18} /></a>}
            {wa && <a aria-label={lang === "ar" ? "كلمنا واتساب" : "Chat on WhatsApp"} href={wa} target="_blank" rel="noopener noreferrer" className="dd-wa-social rounded-full bg-white/10 p-[13px] hover:bg-white/20"><MessageCircle size={18} /></a>}
          </div>
        </div>
        <div><h2 className="mb-3 font-extrabold">{tr("shop", lang)}</h2><ul className={col}>
          {shop.map((l) => <li key={l.key}><Link href={l.href} prefetch={false}>{l.label}</Link></li>)}
        </ul></div>
        <div><h2 className="mb-3 font-extrabold">{brand.name[lang]}</h2><ul className={col}>
          {pages.map((l) => <li key={l.key}><Link href={l.href} prefetch={false}>{l.label}</Link></li>)}
        </ul></div>
        <div><h2 className="mb-3 font-extrabold">{tr("contact", lang)}</h2><ul className={col}>
          {brand.phone?.trim() && <li className="flex min-h-11 items-center gap-2"><Phone size={14} /><a href={`tel:${String(brand.phone).replace(/[^+0-9]/g, "")}`} dir="ltr" className="hover:underline">{brand.phone}</a></li>}
          {brand.email?.trim() && <li className="flex min-h-11 items-center gap-2"><Mail size={14} /><a href={`mailto:${brand.email.trim()}`} className="hover:underline">{brand.email}</a></li>}
          {t(brand.hours, lang).trim() && <li>{arDigits(t(brand.hours, lang), lang)}</li>}
        </ul>
        <h2 className="mb-2 mt-5 font-extrabold">{tr("language", lang)}</h2>
        <LangSwitch lang={lang} /></div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/50">{`© ${arDigits(String(new Date().getFullYear()), lang)} ${t(brand.name, lang)}. ${t(note ?? { ar: "", en: "" }, lang) || tr("rights", lang)}.`}</div>
    </footer>
  );
}
