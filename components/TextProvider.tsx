"use client";
// نصوص الموقع اللي المالك عدّلها من الشاشة، متاحة لكل كومبوننت في المتصفح.
// أي مفتاح مش معدّل بيرجع للنص الافتراضي في lib/i18n.ts.
import { createContext, useContext, useMemo } from "react";
import { tr, type Key, type TextOverrides } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

const C = createContext<TextOverrides>({});

export function TextProvider({ texts, children }: { texts: TextOverrides; children: React.ReactNode }) {
  const v = useMemo(() => texts ?? {}, [texts]);
  return <C.Provider value={v}>{children}</C.Provider>;
}

export const useTexts = () => useContext(C);

// نفس توقيع tr(k, lang) بالظبط، بس بيقرأ من نصوص المتجر.
export function useTr() {
  const texts = useTexts();
  return useMemo(() => (k: Key, lang: Lang) => tr(k, lang, texts), [texts]);
}
