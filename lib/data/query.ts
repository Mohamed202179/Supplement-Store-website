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
// صلة البحث (فحص 2026-12-27: «Muscle Add Whey» رجّع ١٩ واي عام من غير
// منتج Muscle Add في القائمة): الكلمة بتتوزن بمكانها — العلامة والاسم
// قبل النكهة/المقاس، والوصف آخر حاجة — فالمطابق الحقيقي يتصدّر ومطابقة
// الوصف العابرة (كلمة muscle في وصف منتج تاني) ما تغرقش النتائج.
const fields = (p: Product) => ({
  brand: norm(p.brand ?? ""),
  name: norm(`${p.name.ar} ${p.name.en}`),
  variant: norm((p.variants ?? []).map((v) => `${v.flavor?.ar ?? ""} ${v.flavor?.en ?? ""} ${v.size}`).join(" ")),
  desc: norm(`${p.description.ar} ${p.description.en}`),
});
const wordsOf = (q: string) => norm(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const aliasOf = (w: string) => AR_ALIASES[w] ?? Object.entries(AR_ALIASES).find(([k]) => norm(k) === w)?.[1];
// وزن كلمة واحدة في منتج: صفر = مش موجودة. العلامة أعلى وزن لأن بحث
// «علامة + نوع» هو اللي كان بيضيع وسط النتائج العامة.
function wordWeight(f: ReturnType<typeof fields>, w: string): number {
  const cands = [w, ...(aliasOf(w)?.split(" ") ?? [])].filter(Boolean);
  const inField = (text: string) => cands.some((c) => text.includes(c));
  if (inField(f.brand)) return 8;
  if (inField(f.name)) return 6;
  if (inField(f.variant)) return 3;
  if (inField(f.desc)) return 1;
  return 0;
}
export interface Relevance { matched: number; strong: number; weight: number }
export function relevance(p: Product, q: string): Relevance {
  const words = wordsOf(q);
  if (!words.length) return { matched: 0, strong: 0, weight: 0 };
  const f = fields(p);
  let matched = 0;
  let strong = 0;
  let weight = 0;
  for (const w of words) {
    const wt = wordWeight(f, w);
    if (wt > 0) { matched += 1; weight += wt; if (wt > 1) strong += 1; }
  }
  if (!matched) return { matched: 0, strong: 0, weight: 0 };
  // العلامة كلها مكتوبة في البحث (Muscle Add) أو العبارة كاملة في الاسم/
  // العلامة: دفعة حاسمة فوق أي مطابقة جزئية.
  const brandWords = wordsOf(p.brand ?? "");
  if (brandWords.length && brandWords.every((b) => words.includes(b))) weight += 24;
  const phrase = words.join(" ");
  if (words.length > 1 && (f.name.includes(phrase) || f.brand.includes(phrase))) weight += 16;
  // كل كلمات البحث اتحققت: يتقدّم على اللي حقق بعضها مهما كان الوزن.
  if (matched === words.length) weight += 12;
  return { matched, strong, weight };
}
// للتوافق مع أي مستخدم قديم: الوزن هو درجة الصلة.
export function score(p: Product, q: string) {
  return relevance(p, q).weight;
}
export function matches(p: Product, q: string) {
  return !norm(q).trim() || relevance(p, q).matched > 0;
}

// Same filter/sort rules as the mock adapter, over any product list (used by the live catalog and by the browser).
export function listFrom(products: Product[], categories: Category[], q: ListQuery) {
    // سياسة النافد (قرار محمد 2026-12-26): المنتج النافد يفضل ظاهر عادي في
    // القوائم والبحث ومكتوب عليه «نفد المخزون» على الكارت وصفحة المنتج،
    // مش بيختفي. فلتر التوفر بيشتغل زي ما هو للي عايز يصفّي بنفسه.
    let base = products.filter((p) => (q.category ? p.categoryId === categories.find((c) => c.slug === q.category)?.id : true));
    // البحث متعدد الكلمات: لو فيه منتجات حققت كلمتين أو أكتر، اللي حقق
    // كلمة واحدة عامة (واي بس) بيخرج بدل ما يغرق النتيجة — ولو مفيش غير
    // مطابقات كلمة واحدة بتفضل كلها وترتيبها بالوزن (علامة/اسم قبل وصف).
    let hits: Map<string, number> | null = null;
    if (q.q) {
      const rel = new Map<string, Relevance>();
      for (const p of base) {
        const r = relevance(p, q.q);
        if (r.matched > 0) rel.set(p.id, r);
      }
      const wordCount = wordsOf(q.q).length;
      // الحد على المطابقات القوية (علامة/اسم/نوع) مش الوصف: واي عام
      // وصفه فيه muscle بيحقق كلمتين شكليًا ولسه عام.
      const bestStrong = Math.max(0, ...Array.from(rel.values()).map((r) => r.strong));
      const floor = wordCount >= 2 && bestStrong >= 2 ? 2 : 0;
      base = base.filter((p) => (rel.get(p.id)?.strong ?? 0) >= floor && (rel.get(p.id)?.matched ?? 0) > 0);
      hits = new Map(Array.from(rel.entries()).map(([id, r]) => [id, r.weight]));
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
  // الاقتراحات بنفس صلة البحث: الأقوى الأول، مش ترتيب الكتالوج.
  const items = products
    .map((p) => ({ p, r: relevance(p, q) }))
    .filter((x) => x.r.matched > 0)
    .sort((a, b) => b.r.weight - a.r.weight || b.p.sold - a.p.sold)
    .map((x) => x.p);
  const nq = norm(q);
  const cats = categories.filter((c) => norm(c.name.ar + c.name.en).includes(nq));
  const terms = Array.from(new Set(items.map((p) => p.name.en))).slice(0, 5);
  return { products: items.slice(0, 4), categories: cats, terms };
}
