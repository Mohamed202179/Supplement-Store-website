import Link from "next/link";
export default function NotFound() {
  return <div className="container-x py-28 text-center"><p className="text-6xl font-black text-brand-600">404</p><p className="mt-3 text-lg font-bold">الصفحة غير موجودة / Page not found</p><Link href="/ar" className="btn btn-primary mt-6">الرئيسية / Home</Link></div>;
}
