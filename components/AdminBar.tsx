"use client";
// الشريط اللي بيظهر للمالك فوق الموقع: بيقول إنه في وضع التعديل، وبيحوّل
// بين التعديل والمعاينة كعميل، ومنه يروح للوحة التحكم.
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Eye, LayoutDashboard, Pencil } from "lucide-react";
import { useAdminMode } from "./AdminModeProvider";
import type { Lang } from "@/lib/types";

export default function AdminBar() {
  const { admin, preview, setPreview } = useAdminMode();
  const lang = ((useParams()?.lang as Lang) || "ar");
  const ar = lang === "ar";
  const path = usePathname() || "";
  if (!admin || path.includes("/admin")) return null;
  return (
    <>
    <div className="fixed inset-x-0 bottom-0 z-[80] border-t-4 border-amber-400 bg-brand-darker text-white shadow-[0_-6px_24px_rgba(0,0,0,.25)]">
      <div className="container-x flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
        <span className="flex items-center gap-2 font-bold">
          {preview ? <Eye size={16} /> : <Pencil size={16} />}
          {preview ? (ar ? "معاينة كعميل" : "Previewing as a customer") : (ar ? "وضع التعديل" : "Edit mode")}
        </span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setPreview(!preview)} className="rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-brand-darker">
            {preview ? (ar ? "رجوع للتعديل" : "Back to editing") : (ar ? "عرض كالعميل" : "Preview as customer")}
          </button>
          <Link href={`/${lang}/admin`} className="rounded-lg border border-white/40 px-3 py-1.5 font-bold">
            <LayoutDashboard size={14} className="inline align-[-2px]" /> {ar ? "لوحة التحكم" : "Dashboard"}
          </Link>
        </div>
      </div>
    </div>
    {/* مساحة تحت الشريط عشان آخر سطر في الفوتر ميتغطاش */}
    <div aria-hidden className="h-14" />
    </>
  );
}
