"use client";
// النوع المختار في صفحة المنتج، مشترك بين الجاليري وزرار الشراء.
// الجاليري بيقرأ النوع عشان يعرض صوره، وAddToCart بيكتب النوع لما العميل يختار.
// الاختيار بيبدأ من أول نوع متاح في المخزن، زي AddToCart بالظبط.
import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Product } from "@/lib/types";

type PickCtx = { id: string; set: (id: string) => void };
const Ctx = createContext<PickCtx>({ id: "", set: () => {} });

export default function VariantPick({ p, children }: { p: Product; children: ReactNode }) {
  const first = p.variants.find((v) => v.stock > 0) ?? p.variants[0];
  const [id, setId] = useState(first?.id ?? "");
  const value = useMemo(() => ({ id, set: setId }), [id]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useVariantPick = () => useContext(Ctx);
