"use client";
import { usePathname, useRouter } from "next/navigation";
import { switchLang } from "@/lib/langPath";
import type { Lang } from "@/lib/types";

// بيلّين تبديل اللغة في الفوتر: كل واحد بيروح لنفس الصفحة باللغة التانية،
// ومش بيضيّع البحث ولا الترتيب. الصفحة المكافئة مش موجودة = الرئيسية.
export default function LangSwitch({ lang }: { lang: Lang }) {
  const router = useRouter();
  const path = usePathname() || `/${lang}`;
  // الـquery بنقراها وقت الضغط بس، عشان الصفحات تفضل static من غير Suspense.
  const go = (target: Lang) => {
    const qs = typeof window === "undefined" ? "" : window.location.search.replace(/^\?/, "");
    void switchLang((h) => router.push(h), path, target, qs);
  };
  const cls = (active: boolean) => `min-h-11 rounded border px-3 py-2 ${active ? "border-brand-accent text-brand-accent" : "border-white/30"}`;
  return (
    <div className="flex gap-2 text-sm">
      <button type="button" lang="ar" aria-pressed={lang === "ar"} onClick={() => go("ar")} className={cls(lang === "ar")}>العربية</button>
      <button type="button" lang="en" aria-pressed={lang === "en"} onClick={() => go("en")} className={cls(lang === "en")}>English</button>
    </div>
  );
}
