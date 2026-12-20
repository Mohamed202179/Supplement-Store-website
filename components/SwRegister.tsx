"use client";
// تسجيل خدمة الموقع مرة واحدة. الملف نفسه بيحدّث نفسه (skipWaiting + clientsClaim)،
// وكل فتح للاختصار بيجيب الصفحة من الشبكة الأول، فالنسخة الجديدة بتبان لوحدها.
import { useEffect } from "react";

export default function SwRegister() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const start = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" })
        .then((reg) => { void reg.update().catch(() => {}); })
        .catch(() => { /* المتصفح رفض: الموقع بيفضل شغال عادي */ });
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
  }, []);
  return null;
}
