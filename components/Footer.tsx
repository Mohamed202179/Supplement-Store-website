import Link from "next/link";
import { Instagram, MessageCircle, Mail, Phone } from "lucide-react";
import { tr } from "@/lib/i18n";
import { t } from "@/lib/format";
import type { Category, Lang, L10n } from "@/lib/types";
import type { StoreBrand } from "@/lib/brand";
import EditChip from "./EditChip";

export default function Footer({ lang, brand, cats, note }: { lang: Lang; brand: StoreBrand; cats: Category[]; note?: L10n }) {
  const col = "space-y-2 text-sm text-white/70";
  return (
    <footer className="mt-20 bg-brand-darker text-white">
      <div className="border-b border-white/10">
        <div className="container-x grid grid-cols-2 gap-4 py-6 text-sm font-bold md:grid-cols-4">
          {(["trust1", "trust2", "trust3", "trust4"] as const).map((k) => <div key={k} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-brand-accent" />{tr(k, lang)}</div>)}
        </div>
      </div>
      <div className="container-x grid gap-8 py-10 md:grid-cols-4">
        <div>
          {brand.logo
            ? <img src={brand.logo.lockup} alt={t(brand.name, lang)} width={91} height={80} className="mb-3 h-20 w-auto" />
            : <div className="mb-3 flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-accent font-black text-black">{brand.logoLetter}</span><b className="text-lg">{t(brand.name, lang)}</b></div>}
          <p className="text-sm text-white/70">{t(brand.tagline, lang)}</p>
          <div className="mt-2"><EditChip to="template" label={lang === "ar" ? "تعديل بيانات المتجر" : "Edit store details"} /></div>
          <div className="mt-4 flex gap-3">
            <a aria-label="instagram" href={`https://instagram.com/${brand.instagram}`} className="rounded-full bg-white/10 p-2 hover:bg-white/20"><Instagram size={18} /></a>
            <a aria-label="whatsapp" href={`https://wa.me/${brand.whatsapp}`} className="rounded-full bg-white/10 p-2 hover:bg-white/20"><MessageCircle size={18} /></a>
          </div>
        </div>
        <div><h4 className="mb-3 font-extrabold">{tr("shop", lang)}</h4><ul className={col}>
          <li><Link href={`/${lang}/collections/all`}>{tr("all", lang)}</Link></li>
          {cats.slice(0, 6).map((c) => <li key={c.id}><Link href={`/${lang}/collections/${c.slug}`}>{t(c.name, lang)}</Link></li>)}
        </ul></div>
        <div><h4 className="mb-3 font-extrabold">{brand.name[lang]}</h4><ul className={col}>
          <li><Link href={`/${lang}/about`}>{tr("about", lang)}</Link></li>
          <li><Link href={`/${lang}/stores`}>{tr("stores", lang)}</Link></li>
          <li><Link href={`/${lang}/faq`}>{tr("faq", lang)}</Link></li>
          <li><Link href={`/${lang}/shipping`}>{tr("shipping", lang)}</Link></li>
          <li><Link href={`/${lang}/returns`}>{lang === "ar" ? "الاسترجاع والاستبدال" : "Returns & exchange"}</Link></li>
          <li><Link href={`/${lang}/terms`}>{lang === "ar" ? "الشروط والأحكام" : "Terms & conditions"}</Link></li>
          <li><Link href={`/${lang}/contact`}>{tr("contact", lang)}</Link></li>
        </ul></div>
        <div><h4 className="mb-3 font-extrabold">{tr("contact", lang)}</h4><ul className={col}>
          <li className="flex items-center gap-2"><Phone size={14} /><span dir="ltr">{brand.phone}</span></li>
          <li className="flex items-center gap-2"><Mail size={14} />{brand.email}</li>
          <li>{t(brand.hours, lang)}</li>
        </ul>
        <h4 className="mb-2 mt-5 font-extrabold">{tr("region", lang)}</h4>
        <div className="flex gap-2 text-sm">
          <Link href="/ar" className={`rounded border px-3 py-1 ${lang === "ar" ? "border-brand-accent text-brand-accent" : "border-white/30"}`}>العربية</Link>
          <Link href="/en" className={`rounded border px-3 py-1 ${lang === "en" ? "border-brand-accent text-brand-accent" : "border-white/30"}`}>English</Link>
        </div></div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/50">© 2026 {t(brand.name, lang)}. {t(note ?? { ar: "", en: "" }, lang) || tr("rights", lang)}.</div>
    </footer>
  );
}
