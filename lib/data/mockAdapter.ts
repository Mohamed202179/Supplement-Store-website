import type { StoreAdapter } from "./adapter";
import type { ListQuery } from "../types";
import { categories, products } from "./mock";
import { listFrom, suggestFrom } from "./query";

// البيانات التجريبية بتخضع لنفس قواعد البحث/الفلترة/الترتيب بتاعة
// الكتالوج الحي (lib/data/query) عشان اللي يتقاس محليًا هو اللي بيحصل
// على الموقع، مش نسخة تانية من المنطق.
export function listSync(q: ListQuery) {
  return listFrom(products, categories, q);
}

export const mockAdapter: StoreAdapter = {
  async getCategories() { return categories; },
  async listProducts(q: ListQuery) { return listSync(q); },
  async getProduct(slug) { const s = slug.toLowerCase(); return products.find((p) => p.slug === s) ?? null; },
  async getRelated(p, limit = 4) {
    return products.filter((x) => x.id !== p.id && x.categoryId === p.categoryId).concat(products.filter((x) => x.categoryId !== p.categoryId))
      .slice(0, limit);
  },
  async suggest(q) { return suggestFrom(products, categories, q); },
};
