export type Lang = "ar" | "en";
export type L10n = { ar: string; en: string };

export interface Category { id: string; slug: string; name: L10n; tint: string }
export interface Variant {
  id: string; flavor: L10n | null; size: string; price: number; stock: number;
  facts?: { servings: string; serving: string };
  // سعر القايمة قبل خصم النوع نفسه (من storefront_prices)، وهل النوع عليه عرض شغّال.
  // بيتستخدموا في شريحة «عرض الأسبوع»: العرض ممكن يكون على نوع مش الأرخص.
  compareAt?: number; onOffer?: boolean;
}
export interface Product {
  id: string; slug: string; name: L10n; categoryId: string; brand: string;
  price: number; compareAt?: number; rating: number; reviews: number;
  badge?: "new" | "best" | "sale"; goals: string[]; description: L10n; benefits: L10n[];
  facts: { servings: string; serving: string; protein?: string };
  // محتوى المنتج اللي بيتكتب من الـ POS. فاضي = القسم ما يظهرش في الصفحة.
  ingredients?: L10n;
  usage?: L10n;
  // تحذيرات المنتج (كافيين/حساسية/حد يومي) — قسم مستقل باين في صفحة
  // المنتج، بيظهر بس لو مكتوب في محتوى الموقع. فاضي = مفيش قسم.
  warnings?: L10n;
  // أهداف مكتوبة كنص حر (مش مفاتيح goals اللي فوق)، بتتعرض زي ما هي.
  goalsText?: L10n[];
  image?: string;
  // صور زيادة للمنتج من شاشة الإدارة، مرتّبة، والأساسية هي الأولى.
  // منتج من غير صور هنا بيفضل بصورته الواحدة (image) زي ما كان.
  images?: string[];
  // صور كل نوع على حدة (sql/22_web_variant_images.sql)، مفتاحها variant.id.
  // النوع اللي ملوش صور مش بيبقى ليه مفتاح هنا، والصفحة بترجع لصور المنتج.
  variantImages?: Record<string, string[]>;
  variants: Variant[]; createdAt: string; sold: number;
  // كارت نوع واحد في صفحة «كل المنتجات»: معرّف النوع اللي الكارت بيمثله،
  // وبيتبعت في لينك صفحة المنتج (?v=) عشان الصفحة تفتح على نفس النوع.
  cardVariant?: string;
  // الوحدات المبيعة في آخر ٣٠ يوم من الـPOS (view: storefront_bestsellers).
  // بتُستخدم في ترتيب «الأكثر مبيعًا» بس. مش موجودة = صفر (الترتيب القديم زي ما هو).
  sold30?: number;
}
export interface ListQuery {
  category?: string; q?: string; sort?: string; inStock?: boolean; outOfStock?: boolean;
  min?: number; max?: number; brands?: string[]; goals?: string[];
}
export interface ListResult { items: Product[]; total: number; all: number; brands: string[]; maxPrice: number }
