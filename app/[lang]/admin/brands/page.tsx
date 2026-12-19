import { notFound } from "next/navigation";
import { store } from "@/lib/data";
import { isLang } from "@/lib/i18n";
import BrandsAdmin from "./BrandsAdmin";

// صور الماركات: ليستة الماركات بتيجي من نفس كتالوج الموقع، فكل ماركة عنده بتظهر هنا.
export default async function Page({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const res = await store.listProducts({});
  return <BrandsAdmin lang={params.lang} brands={res.brands} />;
}
