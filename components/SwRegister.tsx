"use client";
// تسجيل خدمة الموقع مرة واحدة. الملف نفسه بيحدّث نفسه (skipWaiting + clientsClaim)،
// وكل فتح للاختصار بيجيب الصفحة من الشبكة الأول، فالنسخة الجديدة بتبان لوحدها.
import { useEffect } from "react";

export default function SwRegister() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    // جلسة مفتوحة وقت نشر جديد: الـSW الجديد بياخد السيطرة فورًا
    // (skipWaiting+clientsClaim) بس الصفحة بتفضل بكودها القديم في الذاكرة
    // وبتتنقل بـRSC من النشر الجديد = خليط نسختين يبان لخبطة. إعادة تحميل
    // واحدة لما السيطرة تتغير بتقفل الخليط. صفحات الدفع/السلة/الحساب/
    // الأدمن مستثناة عشان ما نضيّعش إدخال العميل.
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    const onControllerChange = () => {
      if (!hadController || reloaded) return;
      if (/^\/(ar|en)\/(admin|account|checkout|cart)(\/|$)/.test(window.location.pathname)) return;
      try {
        if (sessionStorage.getItem("dd-sw-reloaded") === "1") return;
        sessionStorage.setItem("dd-sw-reloaded", "1");
      } catch { /* بدون تخزين: علم الذاكرة كفاية */ }
      reloaded = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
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
