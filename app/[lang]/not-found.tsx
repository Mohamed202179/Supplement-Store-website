import Link from "next/link";
export default function NotFound() {
  return <div className="container-x py-28 text-center"><p className="text-6xl font-black text-brand-600">404</p><p className="mt-3 text-lg font-bold">الصفحة غير موجودة / Page not found</p><div className="mt-6 flex flex-wrap justify-center gap-3"><Link href="/ar" className="btn btn-primary">الرئيسية / Home</Link><Link href="/ar/collections/all" className="btn btn-outline">كل المنتجات / All products</Link></div></div>;
}
