"use client";
// زر تعديل صغير بيظهر للمالك بس في وضع التعديل، جنب الحاجة اللي بيعدّلها،
// عشان يوصلها من الصفحة نفسها من غير ما يدور في لوحة التحكم.
import Link from "next/link";
import { useParams } from "next/navigation";
import { Pencil } from "lucide-react";
import { useAdminMode } from "./AdminModeProvider";
import type { Lang } from "@/lib/types";

export default function EditChip({ to, label }: { to: "home" | "template" | "settings" | "pages" | "products" | "orders" | "menu" | "branches" | "sections" | "design" | "texts"; label?: string }) {
  const { editMode } = useAdminMode();
  const lang = ((useParams()?.lang as Lang) || "ar");
  if (!editMode) return null;
  const ar = lang === "ar";
  return (
    <Link
      href={`/${lang}/admin/${to}`}
      className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-black text-brand-darker shadow hover:bg-amber-300"
    >
      <Pencil size={12} /> {label || (ar ? "تعديل" : "Edit")}
    </Link>
  );
}
