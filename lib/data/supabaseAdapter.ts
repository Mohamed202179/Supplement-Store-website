// Read-only catalog from the brand's POS schema through the two anon-safe views (see sql/01_storefront_read_views.sql).
// No supabase-js: plain PostgREST over fetch, server side only. Anon key is public by design; it can only read the views.
import type { StoreAdapter } from "./adapter";
import type { Category, ListQuery, Product, Variant } from "../types";
import { brand } from "../brand";
import { listFrom, suggestFrom } from "./query";

type Row = { variant_id: string; group_id: string | null; product_name: string; flavor: string | null; size: string | null; brand: string | null; category_id: string | null; price: number | string; stock: number | string; image_url: string | null; created_at: string };
type CatRow = { id: string; name: string; image_url: string | null };

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

async function rest<T>(path: string): Promise<T> {
  if (!URL_ || !KEY) throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY missing");
  const r = await fetch(`${URL_}/rest/v1/${path}`, {
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Accept-Profile": brand.data.schema },
    next: { revalidate: 60 },
  });
  if (!r.ok) throw new Error(`catalog read failed ${r.status}`);
  return r.json();
}

const tints = ["#e11d48", "#2563eb", "#ea580c", "#7c3aed", "#0d9488", "#ca8a04", "#dc2626", "#475569"];

async function load() {
  const [rows, cats] = await Promise.all([
    rest<Row[]>("storefront_catalog?select=*&order=created_at.desc&limit=2000"),
    rest<CatRow[]>("storefront_categories?select=*&order=name.asc"),
  ]);
  const categories: Category[] = cats.map((c, i) => ({ id: c.id, slug: c.id, name: { ar: c.name, en: c.name }, tint: tints[i % tints.length] }));
  const groups = new Map<string, Row[]>();
  for (const r of rows) { const k = r.group_id ?? r.variant_id; groups.set(k, [...(groups.get(k) ?? []), r]); }
  const products: Product[] = [];
  groups.forEach((rs, key) => {
    const first = rs[0];
    const variants: Variant[] = rs.map((r) => ({
      id: r.variant_id, flavor: r.flavor ? { ar: r.flavor, en: r.flavor } : null,
      size: r.size ?? "", price: Number(r.price), stock: Number(r.stock),
    }));
    products.push({
      id: key, slug: key, name: { ar: first.product_name, en: first.product_name },
      categoryId: first.category_id ?? "", brand: first.brand ?? "",
      price: Math.min(...variants.map((v) => v.price)),
      rating: 0, reviews: 0, goals: [],
      description: { ar: "", en: "" }, benefits: [], facts: { servings: "", serving: "" },
      variants, createdAt: first.created_at, sold: 0,
      // image_url is carried separately; see ProductImage change note in README
      ...(first.image_url ? { image: first.image_url } : {}),
    } as Product);
  });
  return { categories, products };
}

export const supabaseAdapter: StoreAdapter = {
  async getCategories() { return (await load()).categories; },
  async listProducts(q: ListQuery) { const { categories, products } = await load(); return listFrom(products, categories, q); },
  async getProduct(slug) { return (await load()).products.find((p) => p.slug === slug) ?? null; },
  async getRelated(p, limit = 4) {
    const { products } = await load();
    return products.filter((x) => x.id !== p.id && x.categoryId === p.categoryId).concat(products.filter((x) => x.categoryId !== p.categoryId)).slice(0, limit);
  },
  async suggest(q) { const { categories, products } = await load(); return suggestFrom(products, categories, q); },
};
