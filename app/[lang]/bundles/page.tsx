import { notFound } from "next/navigation";
import Link from "next/link";
import { Boxes } from "lucide-react";
import BundleCard from "@/components/BundleCard";
import { getSiteContent } from "@/lib/site";
import { loadBundles } from "@/lib/pricing";
import { isLang, makeTr } from "@/lib/i18n";

// صفحة الباكدجات: كل الباكدجات المنشورة على الموقع في مكان واحد.
// الباكدج المسودة (is_active = false) مش بتظهر هنا، والـview بيرجّع المنشور بس.
export const dynamic = "force-dynamic";

export default async function BundlesPage({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  const ar = lang === "ar";
  const [site, bundles] = await Promise.all([getSiteContent(), loadBundles()]);
  const tr = makeTr(site.texts);

  return (
    <div className="container-x py-6">
      <p className="mb-4 text-xs text-neutral-500">
        <Link href={`/${lang}`}>{tr("home", lang)}</Link> / {ar ? "الباكدجات" : "Bundles"}
      </p>

      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <Boxes size={22} />
        </span>
        <div>
          <h1 className="text-2xl font-black">{ar ? "الباكدجات" : "Bundles"}</h1>
          <p className="text-sm text-neutral-500">
            {ar ? "منتجات مع بعض بسعر أقل — بتوصل زي أي طلب." : "Products together for less — delivered like any order."}
          </p>
        </div>
      </div>

      {bundles.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-neutral-500">
          {ar ? "مفيش باكدجات متاحة دلوقتي." : "No bundles available right now."}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {bundles.map((b) => (
            <BundleCard key={b.id} b={b} lang={lang} />
          ))}
        </div>
      )}
    </div>
  );
}
