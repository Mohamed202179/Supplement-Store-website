"use client";
// النوع المختار في صفحة المنتج، مشترك بين الجاليري وزرار الشراء.
// الجاليري بيقرأ النوع عشان يعرض صوره، وAddToCart بيكتب النوع لما العميل يختار.
// الاختيار بيبدأ من أول نوع متاح في المخزن، زي AddToCart بالظبط.
import { createContext, useContext, useLayoutEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Product } from "@/lib/types";
import { pickVariant } from "@/lib/variantPick";

type PickCtx = { id: string; set: (id: string) => void };
const Ctx = createContext<PickCtx>({ id: "", set: () => {} });

export default function VariantPick({ p, children }: { p: Product; children: ReactNode }) {
  // نفس افتراضي AddToCart بالحرف (أرخص نوع متاح): قبل كده الجاليري كان
  // بيبدأ بأول نوع متاح والسعر بأرخص متاح، فلحظة صورة/سعر مش متطابقين.
  const first = pickVariant(p) ?? p.variants[0];
  const [id, setId] = useState(first?.id ?? "");
  // ?v=<variantId> من كارت «كل المنتجات»: الصفحة بتفتح على النوع اللي الكارت
  // كان بيعرضه (نفس الصورة والسعر). من غير الرابط ده السلوك زي ما هو.
  useLayoutEffect(() => {
    try {
      const wanted = new URLSearchParams(window.location.search).get("v");
      if (wanted && p.variants.some((v) => v.id === wanted)) setId(wanted);
    } catch { /* بدون رابط: النوع الأول زي ما كان */ }
  }, [p.variants]);
  const value = useMemo(() => ({ id, set: setId }), [id]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useVariantPick = () => useContext(Ctx);
