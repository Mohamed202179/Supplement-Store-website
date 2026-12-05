// The storefront only talks to this interface. Swap the implementation in ./index.ts.
import type { Category, ListQuery, ListResult, Product } from "../types";

export interface StoreAdapter {
  getCategories(): Promise<Category[]>;
  listProducts(q: ListQuery): Promise<ListResult>;
  getProduct(slug: string): Promise<Product | null>;
  getRelated(p: Product, limit?: number): Promise<Product[]>;
  suggest(q: string): Promise<{ products: Product[]; categories: Category[]; terms: string[] }>;
}
