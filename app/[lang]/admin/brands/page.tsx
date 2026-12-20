"use client";
// شريط اللوجوهات: قايمة صور بس (من غير أسماء ماركات)، المالك يضيف/يغيّر/يحذف صورة،
// والترتيب هو اللي بيظهر في الشريط المتحرك في الرئيسية.
import { useParams } from "next/navigation";
import type { Lang } from "@/lib/types";
import BrandsAdmin from "./BrandsAdmin";

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  return <BrandsAdmin lang={lang} />;
}
