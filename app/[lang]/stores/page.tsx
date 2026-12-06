import { notFound } from "next/navigation";
import { MapPin, Phone, Clock } from "lucide-react";
import PageHero from "@/components/PageHero";
import { getSiteBranches, getSiteContent } from "@/lib/site";
import { isLang, makeTr } from "@/lib/i18n";
import { t } from "@/lib/format";

// الفروع بقت ليستة في لوحة التحكم (web_branches): اسم، عنوان، تليفون، مواعيد، ولينك خريطة.
export default async function Stores({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  const [branches, site] = await Promise.all([getSiteBranches(), getSiteContent()]);
  const tr = makeTr(site.texts);
  return (
    <>
      <PageHero title={tr("stores", lang)} sub={t(site.hours, lang)} />
      <div className="container-x grid gap-4 py-12 sm:grid-cols-2">
        {branches.length === 0 && <p className="text-neutral-400">{lang === "ar" ? "مفيش فروع مضافة." : "No branches yet."}</p>}
        {branches.map((b) => {
          const name = (lang === "ar" ? b.name_ar : b.name_en) || b.name_ar || b.name_en;
          const city = (lang === "ar" ? b.city_ar : b.city_en) || "";
          const address = (lang === "ar" ? b.address_ar : b.address_en) || b.address_ar || b.address_en;
          const hours = (lang === "ar" ? b.hours_ar : b.hours_en) || b.hours_ar || b.hours_en;
          const mapHref = b.map_url?.trim() || `https://maps.google.com/?q=${encodeURIComponent(`${address} ${city}`)}`;
          return (
            <div key={b.id} className="rounded-xl border p-6">
              {city && <span className="rounded bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">{city}</span>}
              <h3 className="mt-2 text-lg font-black">{name}</h3>
              <p className="mt-2 flex items-center gap-2 text-sm text-neutral-600"><MapPin size={16} />{address}</p>
              {b.phone && <p className="mt-1 flex items-center gap-2 text-sm text-neutral-600"><Phone size={16} /><span dir="ltr">{b.phone}</span></p>}
              {hours && <p className="mt-1 flex items-center gap-2 text-sm text-neutral-600"><Clock size={16} />{hours}</p>}
              <a className="btn btn-outline mt-4 py-2 text-xs" href={mapHref} target="_blank" rel="noreferrer">{tr("mapOpen", lang)}</a>
            </div>
          );
        })}
      </div>
    </>
  );
}
