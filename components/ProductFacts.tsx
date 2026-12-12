"use client";
import type { Product } from "@/lib/types";
import { useVariantPick } from "./VariantPick";

export default function ProductFacts({ p, labels }: { p: Product; labels: Record<"title" | "servings" | "serving" | "protein" | "brand", string> }) {
  const { id } = useVariantPick();
  const current = p.variants.find(v => v.id === id)?.facts;
  // Live catalog product-wide serving values are blank; only demo data has these defaults.
  const rows = [[labels.servings, current?.servings ?? p.facts.servings], [labels.serving, current?.serving ?? p.facts.serving],
    [labels.protein, p.facts.protein], [labels.brand, p.brand]].filter(([,value]) => value?.trim());
  if (!rows.length) return null;
  return <section className="rv"><h2 className="h-section mb-4 !text-xl">{labels.title}</h2>
    <dl className="divide-y rounded-xl border text-sm">{rows.map(([label, value]) => (
      <div key={label} className="flex justify-between gap-3 px-4 py-3"><dt className="text-neutral-500">{label}</dt><dd className="text-end font-bold" dir="auto">{value}</dd></div>
    ))}</dl>
  </section>;
}
