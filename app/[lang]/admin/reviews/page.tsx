"use client";
// آراء العملاء: شاشة المالك لإضافة الآراء وحذفها. التخزين في إعدادات الموقع نفسها.
import { useParams } from "next/navigation";
import type { Lang } from "@/lib/types";
import ReviewsAdmin from "./ReviewsAdmin";

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  return <ReviewsAdmin lang={lang} />;
}
