"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// جسم 404 بلغة الصفحة بس (فحص 2026-12-27: كان ثنائي اللغة في العربي
// والإنجليزي). not-found في Next 14 ما بياخدش params، فاللغة بتتقرأ من
// المسار نفسه (/ar/... أو /en/...) والروابط بتروح لنفس اللغة.
export default function NotFound() {
  const path = usePathname() ?? "";
  const lang = path.startsWith("/en") ? "en" : "ar";
  const ar = lang === "ar";
  return (
    <div className="container-x py-28 text-center">
      <p className="text-6xl font-black text-brand-600">{ar ? "٤٠٤" : "404"}</p>
      <h1 className="mt-3 text-lg font-bold">{ar ? "الصفحة غير موجودة" : "Page not found"}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-neutral-500">
        {ar ? "الرابط ده مش موجود أو اتنقل. جرّب من الصفحة الرئيسية أو شوف كل المنتجات." : "This link doesn't exist or has moved. Try the home page or browse all products."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link prefetch={false} href={`/${lang}/`} className="btn btn-primary">{ar ? "الرئيسية" : "Home"}</Link>
        <Link prefetch={false} href={`/${lang}/collections/all/`} className="btn btn-outline">{ar ? "كل المنتجات" : "All products"}</Link>
      </div>
    </div>
  );
}
