import type { StoreAdapter } from "./adapter";
import type { Product, ListQuery } from "../types";
import { categories, products } from "./mock";

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u064B-\u065F]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه");
const inStock = (p: Product) => p.variants.some((v) => v.stock > 0);
const hay = (p: Product) => norm(`${p.name.ar} ${p.name.en} ${p.brand} ${p.description.ar} ${p.description.en}`);

function matches(p: Product, q: string) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  const h = hay(p);
  return words.every((w) => h.includes(w));
}

export function listSync(q: ListQuery) {
    let base = products.filter((p) => (q.category ? p.categoryId === categories.find((c) => c.slug === q.category)?.id : true));
    if (q.q) base = base.filter((p) => matches(p, q.q!));
    const all = base.length;
    const brands = Array.from(new Set(base.map((p) => p.brand))).sort();
    const maxPrice = Math.max(0, ...base.map((p) => p.price));
    let items = base.filter((p) => {
      if (q.inStock && !q.outOfStock && !inStock(p)) return false;
      if (q.outOfStock && !q.inStock && inStock(p)) return false;
      if (q.min != null && p.price < q.min) return false;
      if (q.max != null && p.price > q.max) return false;
      if (q.brands?.length && !q.brands.includes(p.brand)) return false;
      if (q.goals?.length && !q.goals.some((g) => p.goals.includes(g))) return false;
      return true;
    });
    const s = q.sort || (q.q ? "relevance" : "featured");
    const sorters: Record<string, (a: Product, b: Product) => number> = {
      "price-ascending": (a, b) => a.price - b.price,
      "price-descending": (a, b) => b.price - a.price,
      "title-ascending": (a, b) => a.name.en.localeCompare(b.name.en),
      "created-descending": (a, b) => b.createdAt.localeCompare(a.createdAt),
      "best-selling": (a, b) => b.sold - a.sold,
      featured: (a, b) => b.sold * b.rating - a.sold * a.rating,
      relevance: (a, b) => b.sold - a.sold,
    };
    items = [...items].sort(sorters[s] || sorters.featured);
    return { items, total: items.length, all, brands, maxPrice };
}

export const mockAdapter: StoreAdapter = {
  async getCategories() { return categories; },
  async listProducts(q: ListQuery) { return listSync(q); },
  async getProduct(slug) { return products.find((p) => p.slug === slug) ?? null; },
  async getRelated(p, limit = 4) {
    return products.filter((x) => x.id !== p.id && x.categoryId === p.categoryId).concat(products.filter((x) => x.categoryId !== p.categoryId))
      .slice(0, limit);
  },
  async suggest(q) {
    const items = products.filter((p) => matches(p, q));
    const nq = norm(q);
    const cats = categories.filter((c) => norm(c.name.ar + c.name.en).includes(nq));
    const terms = Array.from(new Set(items.map((p) => p.name.en))).slice(0, 5);
    return { products: items.slice(0, 4), categories: cats, terms };
  },
};
