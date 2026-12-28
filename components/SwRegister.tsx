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
    let reloadedFor: ServiceWorker | null = null;
    const onControllerChange = () => {
      if (!hadController) return;
      if (/^\/(ar|en)\/(admin|account|checkout|cart)(\/|$)/.test(window.location.pathname)) return;
      // إعادة تحميل واحدة لكل نسخة SW جديدة بعينها (هوية الـcontroller):
      // نشر تانٍ في جلسة طويلة يعيد التحميل مرة كمان بدل خلط نسختين،
      // ونفس النسخة ما تعيدش مرتين. بعد إعادة التحميل مفيش controllerchange
      // جديد غير بنشر جديد، فمفيش حلقة.
      const ctrl = navigator.serviceWorker.controller;
      if (!ctrl || reloadedFor === ctrl) return;
      reloadedFor = ctrl;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    let registration: ServiceWorkerRegistration | null = null;
    let lastCheck = 0;
    const checkUpdate = () => {
      if (!registration) return;
      const now = Date.now();
      if (now - lastCheck < 15 * 60 * 1000) return;
      lastCheck = now;
      void registration.update().catch(() => {});
    };
    const start = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" })
        .then((reg) => { registration = reg; lastCheck = Date.now(); void reg.update().catch(() => {}); })
        .catch(() => { /* المتصفح رفض: الموقع بيفضل شغال عادي */ });
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    // جلسة هوم سكرين طويلة بتنقّلات SPA بس: فحص تحديث عند الرجوع للواجهة
    // ودوريًا كل ساعة (بحد أدنى ربع ساعة بين الفحوص)، فالنشر الجديد يوصل
    // من غير إعادة تحميل كاملة يدوية. منطق إعادة التحميل واستثناءاته زي ما هي.
    const onVisible = () => { if (!document.hidden) checkUpdate(); };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(checkUpdate, 60 * 60 * 1000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);
  return null;
}
