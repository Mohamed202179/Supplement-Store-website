import { notFound } from "next/navigation";
import { MapPin, Phone } from "lucide-react";
import PageHero from "@/components/PageHero";
import { brand } from "@/lib/brand";
import { isLang, tr } from "@/lib/i18n";
import { t } from "@/lib/format";

export default function Stores({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  return (
    <>
      <PageHero title={tr("stores", lang)} sub={t(brand.hours, lang)} />
      <div className="container-x grid gap-4 py-12 sm:grid-cols-2">
        {brand.stores.map((s) => (
          <div key={s.phone} className="rounded-xl border p-6">
            <span className="rounded bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">{t(s.city, lang)}</span>
            <h3 className="mt-2 text-lg font-black">{t(s.name, lang)}</h3>
            <p className="mt-2 flex items-center gap-2 text-sm text-neutral-600"><MapPin size={16} />{t(s.address, lang)}</p>
            <p className="mt-1 flex items-center gap-2 text-sm text-neutral-600"><Phone size={16} /><span dir="ltr">{s.phone}</span></p>
            <a className="btn btn-outline mt-4 py-2 text-xs" href={`https://maps.google.com/?q=${encodeURIComponent(s.address.en + " " + s.city.en)}`}>{lang === "ar" ? "افتح الخريطة" : "Open map"}</a>
          </div>
        ))}
      </div>
    </>
  );
}
