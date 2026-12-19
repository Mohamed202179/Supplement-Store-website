"use client";
// علم المعاينة: بيقرا ?ddpv=1..4 من اللينك وبيحطه على <html> عشان الـ CSS يعرض
// شكل الخصم المطلوب. من غير اللينك مفيش أي تغيير خالص.
import { useEffect } from "react";
export default function DdPreviewFlag() {
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("ddpv");
    if (v && /^[1-4]$/.test(v)) document.documentElement.setAttribute("data-ddpv", v);
    else document.documentElement.removeAttribute("data-ddpv");
  }, []);
  return null;
}
