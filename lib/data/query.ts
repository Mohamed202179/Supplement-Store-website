import type { Category, ListQuery, Product } from "../types";

export const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u064B-\u065F]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
const inStock = (p: Product) => p.variants.some((v) => v.stock > 0);
// نفس خريطة البحث العربي اللي في الـPOS: المنتجات أسماؤها إنجليزي، فالكلمة العربي
// بتتحوّل لكلمات إنجليزي بتدور بيها. أي إضافة هنا تتحط في الاتنين.
const AR_ALIASES: Record<string, string> = {
  كرياتين: "creatine",
  بروتين: "protein whey",
  واي: "whey",
  امينو: "amino",
  امنيو: "amino",
  ايزو: "iso",
  كارب: "carbo carbohydrates",
  كاربوهيدرات: "carbohydrates carbo",
  بيتا: "beta alanine",
  الانين: "alanine",
  ارجينين: "arginine",
  كافيين: "caffeine",
  حرق: "fat burner lipo",
  فات: "fat burner",
  فيتامين: "vitamin",
  مالتى: "multi",
  مولتي: "multi",
  شيكر: "shaker",
  اكسسوار: "accessories",
  اكسسوارات: "accessories",
  مكمل: "supplement",
  مكملات: "supplement",
  جينر: "gainer mass",
  ماس: "mass",
  جلوتامين: "glutamine",
  كرنيتين: "carnitine",
  سيتريلين: "citrulline",
  اميجا: "omega",
  اوميجا: "omega",
  زنك: "zinc",
  مالتيفيتامين: "multivitamin",
  كرياتين_مونوهيدرات: "creatine monohydrate",
};
const hay = (p: Product) =>
  norm(
    `${p.name.ar} ${p.name.en} ${p.brand} ${p.description.ar} ${p.description.en} ` +
    (p.variants ?? []).map((v) => `${v.flavor?.ar ?? ""} ${v.flavor?.en ?? ""} ${v.size}`).join(" ")
  );
// عدد كلمات البحث اللي المنتج ردّ عليها: أي كلمة تنفع لوحدها، واللي يجمع أكتر يتقدّم.
export function score(p: Product, q: string) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return 0;
  const h = hay(p);
  let n = 0;
  for (const w of words) {
    if (h.includes(w)) { n += 1; continue; }
    const alias = AR_ALIASES[w] ?? Object.entries(AR_ALIASES).find(([k]) => norm(k) === w)?.[1];
    if (alias && alias.split(" ").some((a) => a && h.includes(a))) n += 1;
  }
  return n;
}
export function matches(p: Product, q: string) {
  return !norm(q).trim() || score(p, q) > 0;
}

// Same filter/sort rules as the mock adapter, over any product list (used by the live catalog and by the browser).
export function listFrom(products: Product[], categories: Category[], q: ListQuery) {
    // سياسة النافد (قرار محمد 2026-12-26): المنتج النافد يفضل ظاهر عادي في
    // القوائم والبحث ومكتوب عليه «نفد المخزون» على الكارت وصفحة المنتج،
    // مش بيختفي. فلتر التوفر بيشتغل زي ما هو للي عايز يصفّي بنفسه.
    let base = products.filter((p) => (q.category ? p.categoryId === categories.find((c) => c.slug === q.category)?.id : true));
    // البحث: أي كلمة بتحقق بتدخل، والترتيب بيرفع اللي حقّق كلمات أكتر.
    let hits: Map<string, number> | null = null;
    if (q.q) {
      const sc = new Map<string, number>();
      base = base.filter((p) => { const n = score(p, q.q!); if (n > 0) sc.set(p.id, n); return n > 0; });
      hits = sc;
    }
    const all = base.length;
    const brands = Array.from(new Set(base.map((p) => p.brand).filter(Boolean))).sort();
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
      "best-selling": (a, b) => (b.sold30 ?? 0) - (a.sold30 ?? 0),
      featured: (a, b) => b.sold * b.rating - a.sold * a.rating,
      relevance: (a, b) => (hits?.get(b.id) ?? 0) - (hits?.get(a.id) ?? 0) || b.sold - a.sold,
    };
    items = [...items].sort(sorters[s] || sorters.featured);
    return { items, total: items.length, all, brands, maxPrice };
}

export function suggestFrom(products: Product[], categories: Category[], q: string) {
  const items = products.filter((p) => matches(p, q));
  const nq = norm(q);
  const cats = categories.filter((c) => norm(c.name.ar + c.name.en).includes(nq));
  const terms = Array.from(new Set(items.map((p) => p.name.en))).slice(0, 5);
  return { products: items.slice(0, 4), categories: cats, terms };
}
