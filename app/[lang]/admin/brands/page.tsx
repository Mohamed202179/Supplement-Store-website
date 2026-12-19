"use client";
// صور الماركات: ليستة الماركات بتيجي من كتالوج الموقع نفسه (نفس ترتيب شريط الرئيسية)،
// وكل ماركة ليها صورة واحدة يرفعها المالك من هنا.
import { useParams } from "next/navigation";
import type { Lang } from "@/lib/types";
import BrandsAdmin from "./BrandsAdmin";

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  return <BrandsAdmin lang={lang} />;
}
