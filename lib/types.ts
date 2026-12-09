export type Lang = "ar" | "en";
export type L10n = { ar: string; en: string };

export interface Category { id: string; slug: string; name: L10n; tint: string }
export interface Variant { id: string; flavor: L10n | null; size: string; price: number; stock: number }
export interface Product {
  id: string; slug: string; name: L10n; categoryId: string; brand: string;
  price: number; compareAt?: number; rating: number; reviews: number;
  badge?: "new" | "best" | "sale"; goals: string[]; description: L10n; benefits: L10n[];
  facts: { servings: string; serving: string; protein?: string };
  image?: string;
  // صور زيادة للمنتج من شاشة الإدارة، مرتّبة، والأساسية هي الأولى.
  // منتج من غير صور هنا بيفضل بصورته الواحدة (image) زي ما كان.
  images?: string[];
  // صور كل نوع على حدة (sql/22_web_variant_images.sql)، مفتاحها variant.id.
  // النوع اللي ملوش صور مش بيبقى ليه مفتاح هنا، والصفحة بترجع لصور المنتج.
  variantImages?: Record<string, string[]>;
  variants: Variant[]; createdAt: string; sold: number;
}
export interface ListQuery {
  category?: string; q?: string; sort?: string; inStock?: boolean; outOfStock?: boolean;
  min?: number; max?: number; brands?: string[]; goals?: string[];
}
export interface ListResult { items: Product[]; total: number; all: number; brands: string[]; maxPrice: number }
