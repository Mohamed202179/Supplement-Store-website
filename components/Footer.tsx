import Link from "next/link";
import { Instagram, MessageCircle, Mail, Phone } from "lucide-react";
import { makeTr, type TextOverrides } from "@/lib/i18n";
import { t } from "@/lib/format";
import type { Lang, L10n } from "@/lib/types";
import type { StoreBrand } from "@/lib/brand";
import type { ResolvedLink } from "@/lib/links";
import EditChip from "./EditChip";
import { waLink } from "@/lib/whatsapp";

export default function Footer({
  lang, brand, note, texts, trust, shop, pages,
}: {
  lang: Lang; brand: StoreBrand; note?: L10n; texts?: TextOverrides; trust?: L10n[]; shop: ResolvedLink[]; pages: ResolvedLink[];
}) {
  const tr = makeTr(texts);
  const col = "space-y-2 text-sm text-white/70";
  return (
    <footer className="mt-20 bg-brand-darker text-white">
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
            <a aria-label="instagram" href={`https://instagram.com/${brand.instagram}`} className="rounded-full bg-white/10 p-2 hover:bg-white/20"><Instagram size={18} /></a>
            <a aria-label="whatsapp" href={waLink(brand.whatsapp)} className="dd-wa-social rounded-full bg-white/10 p-2 hover:bg-white/20"><MessageCircle size={18} /></a>
          </div>
        </div>
        <div><h4 className="mb-3 font-extrabold">{tr("shop", lang)}</h4><ul className={col}>
          {shop.map((l) => <li key={l.key}><Link href={l.href}>{l.label}</Link></li>)}
        </ul></div>
        <div><h4 className="mb-3 font-extrabold">{brand.name[lang]}</h4><ul className={col}>
          {pages.map((l) => <li key={l.key}><Link href={l.href}>{l.label}</Link></li>)}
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
