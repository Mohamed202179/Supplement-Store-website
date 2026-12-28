"use client";
import { useEffect } from "react";

// شريحة القسم النشطة في صف الشرائح الأفقي: رابط مباشر لقسم في آخر الصف
// كان بيفتح والشريحة مقصوصة برّه الشاشة فالعميل ما يشوفش هو فين.
// التمرير جوه الصف بس (inline nearest) من غير ما الصفحة نفسها تتحرك.
export default function ActiveChipScroll() {
  useEffect(() => {
    document
      .querySelector('[data-chip-active="1"]')
      ?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, []);
  return null;
}
