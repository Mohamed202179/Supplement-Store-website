"use client";
import { createContext, useContext, useMemo } from "react";
import type { Category, ListQuery, Product } from "@/lib/types";
import { listFrom, suggestFrom } from "@/lib/data/query";

// Catalog loaded on the server (from the brand's data source) and handed to the browser filters.
const C = createContext<{ products: Product[]; categories: Category[] } | null>(null);
export function CatalogProvider({ products, categories, children }: { products: Product[]; categories: Category[]; children: React.ReactNode }) {
  const v = useMemo(() => ({ products, categories }), [products, categories]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
export function useCatalog() {
  const c = useContext(C);
  if (!c) throw new Error("CatalogProvider missing");
  return {
    products: c.products,
    categories: c.categories,
    list: (q: ListQuery) => listFrom(c.products, c.categories, q),
    suggest: (q: string) => suggestFrom(c.products, c.categories, q),
  };
}
