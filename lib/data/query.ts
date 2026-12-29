import type { Category, ListQuery, Product } from "../types";
import { pickVariant } from "../variantPick";

// السعر اللي العميل شايفه على الكارت: أرخص نوع متاح (pickVariant، نفس
// اختيار الكارت)، ولو كله نافد أرخص نوع عمومًا — مش p.price اللي هو أرخص
// نوع عمومًا حتى لو نافد. فلتر/فرز/سلايدر السعر واقتراح البحث لازم
// يشتغلوا على المعروض، وإلا كارت بـ٥٥٠٠ يعدّي فلتر «لحد ٣٠٠٠» عشان نوع
// نافد منه بـ٢٤٠٠، ويترتب كأنه بـ٢٤٠٠ في فرز السعر.
export const displayPrice = (p: Product) => pickVariant(p)?.price ?? p.price;

// تطبيع البحث: أرقام عربية مشرقية/فارسية لأرقام لاتينية (الموقع بيعرض
// أرقامًا عربية في العربي، فبحث «٥ lb» لازم يلاقي مقاس 5)، حذف التطويل
// والتشكيل وعلامات اللاتيني المركبة، وتوحيد الهمزات/الياء/التاء.
export const norm = (s: string) => s.toLowerCase().normalize("NFKD")
  .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
  .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
  .replace(/[\u064B-\u065F\u0640\u0300-\u036F]/g, "")
  .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
  .replace(/ؤ/g, "و").replace(/ئ/g, "ي");
const inStock = (p: Product) => p.variants.some((v) => v.stock > 0);
// قرار محمد 2026-12-29: أي منتج نافد يبقى آخر حاجة في أي قائمة أو فلتر،
// والمخزون العادي يبدأ الأول — مهما كان الفرز المختار (سعر/اسم/أحدث/أكثر
// مبيعًا/صلة بحث). الفرز المختار بيشتغل جوه كل مجموعة زي ما هو. كارت النوع
// في «كل المنتجات» نوعه واحد، فالنوع النافد بيروح آخر القائمة حتى لو باقي
// أنواع منتجه متوفرة.
const stockRank = (p: Product) => (inStock(p) ? 0 : 1);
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
  كولاجين: "collagen",
  اشواجاندا: "ashwagandha",
  مغنيسيوم: "magnesium",
  تخسيس: "fat burner lipo",
  ارجنين: "arginine",
  سيترولين: "citrulline",
  "بي سي ايه": "bcaa",
};
// صلة البحث (فحص 2026-12-27: «Muscle Add Whey» رجّع ١٩ واي عام من غير
// منتج Muscle Add في القائمة): الكلمة بتتوزن بمكانها — العلامة والاسم
// قبل النكهة/المقاس، والوصف آخر حاجة — فالمطابق الحقيقي يتصدّر ومطابقة
// الوصف العابرة (كلمة muscle في وصف منتج تاني) ما تغرقش النتائج.
// علامة/اسم ملزوقين CamelCase (MuscleAdd) بيتفكّوا لكلمات وبيفضل الشكل
// الملزوق نفسه قابل للبحث، فبحث «muscle add» يلاقي MuscleAdd وبحث
// «muscleadd» يفضل شغال.
const splitGlued = (s: string) => {
  const split = s.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
  return split === s ? s : `${split} ${s}`;
};
const fields = (p: Product, categoryText = "") => ({
  brand: norm(splitGlued(p.brand ?? "")),
  // الاسم الحي واحد للغتين: مضاعفته كانت بتصنع عبارة وهمية عبر حد النسختين.
  name: norm(splitGlued(p.name.ar === p.name.en ? p.name.en : `${p.name.ar} ${p.name.en}`)),
  category: norm(categoryText),
  // كل نوع لوحده: نكهة نوع ومقاس نوع تاني ما يعملوش نوع مش موجود.
  variants: (p.variants ?? []).map((v) => norm(`${v.flavor?.ar ?? ""} ${v.flavor?.en ?? ""} ${v.size}`)),
  desc: norm(p.description.ar === p.description.en ? p.description.en : `${p.description.ar} ${p.description.en}`),
});
// تكرار كلمة البحث ما يضخمش الدرجة («whey whey»).
// مرادفات عبارات متعددة الكلمات («بي سي ايه») بتتبدل قبل التقسيم، وإلا
// مفتاح العبارة الكاملة عمره ما بيطابق كلمة واحدة.
const wordsOf = (q: string) => {
  let s = norm(q);
  for (const [k, v] of Object.entries(AR_ALIASES)) if (k.includes(" ")) s = s.split(norm(k)).join(` ${v} `);
  return Array.from(new Set(s.split(/[^\p{L}\p{N}]+/u).filter(Boolean)));
};
const aliasOf = (w: string) => AR_ALIASES[w] ?? Object.entries(AR_ALIASES).find(([k]) => norm(k) === w)?.[1];
// وزن كلمة واحدة في منتج: صفر = مش موجودة. العلامة أعلى وزن لأن بحث
// «علامة + نوع» هو اللي كان بيضيع وسط النتائج العامة.
// مطابقة كلمة: كلمة كاملة أو بداية كلمة = وزن الحقل كامل؛ وجودها جوه
// كلمة تانية بس (iso جوه cortisol) = وزن ضعيف، مش مطابقة قوية.
function fieldWeight(text: string, cands: string[], full: number): number {
  if (!text) return 0;
  const tokens = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  let weak = false;
  let prefix = false;
  for (const c of cands) {
    if (tokens.some((tok) => tok === c)) return full;
    // بداية كلمة أضعف من الكلمة الكاملة: «muscle» ما تساويش علامة
    // Muscletech بعلامة Muscle الحقيقية، بس تفضل مطابقة قوية.
    if (c.length >= 3 && tokens.some((tok) => tok.startsWith(c))) prefix = true;
    if (text.includes(c)) weak = true;
  }
  if (prefix) return Math.max(2, full - 3);
  return weak ? 1 : 0;
}
function wordWeight(f: ReturnType<typeof fields>, w: string): number {
  const cands = [w, ...(aliasOf(w)?.split(" ") ?? [])].filter(Boolean);
  return Math.max(
    fieldWeight(f.brand, cands, 8),
    fieldWeight(f.name, cands, 6),
    fieldWeight(f.category, cands, 4),
    fieldWeight(f.desc, cands, 1),
  );
}
export interface Relevance { matched: number; strong: number; weight: number }
export function relevance(p: Product, q: string, categoryText = ""): Relevance {
  const words = wordsOf(q);
  if (!words.length) return { matched: 0, strong: 0, weight: 0 };
  const f = fields(p, categoryText);
  let matched = 0;
  let strong = 0;
  let weight = 0;
  const baseStrong = new Set<string>();
  for (const w of words) {
    const wt = wordWeight(f, w);
    if (wt > 0) { matched += 1; weight += wt; if (wt > 1) { strong += 1; baseStrong.add(w); } }
  }
  // كلمات النوع (نكهة/مقاس) بتتحسب على أفضل نوع واحد، مش مجموع الأنواع:
  // «chocolate 5 lb» ما يطابقش منتج عنده Chocolate 2lb وVanilla 5lb.
  let bestVariant: string[] = [];
  for (const vt of f.variants) {
    const hits = words.filter((w) => !baseStrong.has(w)
      && fieldWeight(vt, [w, ...(aliasOf(w)?.split(" ") ?? [])].filter(Boolean), 3) > 1);
    if (hits.length > bestVariant.length) bestVariant = hits;
  }
  for (const w of bestVariant) {
    strong += 1; weight += 3;
    if (!words.some((x) => x === w && wordWeight(f, x) > 0)) matched += 1;
  }
  if (!matched) return { matched: 0, strong: 0, weight: 0 };
  // العلامة كلها مكتوبة في البحث (Muscle Add) أو العبارة كاملة في الاسم/
  // العلامة: دفعة حاسمة فوق أي مطابقة جزئية.
  const brandWords = wordsOf(splitGlued(p.brand ?? ""));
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

// حد الصلة المشترك بين صفحة البحث والاقتراحات: الاقتراح اللي يظهر لازم
// يفضل ظاهر بعد الضغط، فالاتنين بيستخدموا نفس الحد بالحرف.
function relevanceFloor(rel: Map<string, Relevance>, q: string): number {
  const wordCount = wordsOf(q).length;
  const bestStrong = Math.max(0, ...Array.from(rel.values()).map((r) => r.strong));
  // كلمة واحدة: مطابقة قوية موجودة = الضعيفة جوه كلمة تانية تخرج
  // («iso» ما يرجعش Cortisol). مفيش قوية = الضعيفة تفضل كبحث تقريبي.
  if (wordCount === 1) return bestStrong >= 1 ? 1 : 0;
  if (wordCount < 2 || bestStrong < 2) return 0;
  return bestStrong >= wordCount ? wordCount : 2;
}

// Same filter/sort rules as the mock adapter, over any product list (used by the live catalog and by the browser).
export function listFrom(products: Product[], categories: Category[], q: ListQuery) {
    // سياسة النافد (قرار محمد 2026-12-26): المنتج النافد يفضل ظاهر عادي في
    // القوائم والبحث ومكتوب عليه «نفد المخزون» على الكارت وصفحة المنتج،
    // مش بيختفي. فلتر التوفر بيشتغل زي ما هو للي عايز يصفّي بنفسه.
    // وترتيبه (قرار 2026-12-29): آخر القائمة دايمًا، المتوفر يبدأ الأول.
    let base = products.filter((p) => (q.category ? p.categoryId === categories.find((c) => c.slug === q.category)?.id : true));
    // البحث متعدد الكلمات: لو فيه منتجات حققت كلمتين أو أكتر، اللي حقق
    // كلمة واحدة عامة (واي بس) بيخرج بدل ما يغرق النتيجة — ولو مفيش غير
    // مطابقات كلمة واحدة بتفضل كلها وترتيبها بالوزن (علامة/اسم قبل وصف).
    let hits: Map<string, number> | null = null;
    if (q.q) {
      const catText = new Map(categories.map((c) => [c.id, `${c.name.ar} ${c.name.en}`]));
      const rel = new Map<string, Relevance>();
      for (const p of base) {
        const r = relevance(p, q.q, catText.get(p.categoryId) ?? "");
        if (r.matched > 0) rel.set(p.id, r);
      }
      // الحد على المطابقات القوية (علامة/اسم/نوع) مش الوصف، ولو فيه
      // منتج حقق كل الكلمات بقوة اللي حقق أقل من الكل بيخرج
      // («Muscle Add Whey» كان بيرجع واي عام حقق كلمتين من تلاتة).
      const floor = relevanceFloor(rel, q.q);
      base = base.filter((p) => (rel.get(p.id)?.strong ?? 0) >= floor && (rel.get(p.id)?.matched ?? 0) > 0);
      hits = new Map(Array.from(rel.entries()).map(([id, r]) => [id, r.weight]));
    }
    const all = base.length;
    const brands = Array.from(new Set(base.map((p) => p.brand).filter(Boolean))).sort();
    const maxPrice = Math.max(0, ...base.map(displayPrice));
    let items = base.filter((p) => {
      if (q.inStock && !q.outOfStock && !inStock(p)) return false;
      if (q.outOfStock && !q.inStock && inStock(p)) return false;
      if (q.min != null && displayPrice(p) < q.min) return false;
      if (q.max != null && displayPrice(p) > q.max) return false;
      if (q.brands?.length && !q.brands.includes(p.brand)) return false;
      if (q.goals?.length && !q.goals.some((g) => p.goals.includes(g))) return false;
      return true;
    });
    const s = q.sort || (q.q ? "relevance" : "featured");
    const sorters: Record<string, (a: Product, b: Product) => number> = {
      "price-ascending": (a, b) => displayPrice(a) - displayPrice(b),
      "price-descending": (a, b) => displayPrice(b) - displayPrice(a),
      "title-ascending": (a, b) => a.name.en.localeCompare(b.name.en),
      "created-descending": (a, b) => b.createdAt.localeCompare(a.createdAt),
      "best-selling": (a, b) => (b.sold30 ?? 0) - (a.sold30 ?? 0),
      featured: (a, b) => b.sold * b.rating - a.sold * a.rating,
      relevance: (a, b) => (hits?.get(b.id) ?? 0) - (hits?.get(a.id) ?? 0) || (b.sold30 ?? 0) - (a.sold30 ?? 0) || a.name.en.localeCompare(b.name.en),
    };
    const sorter = sorters[s] || sorters.featured;
    items = [...items].sort((a, b) => stockRank(a) - stockRank(b) || sorter(a, b));
    return { items, total: items.length, all, brands, maxPrice };
}

export function suggestFrom(products: Product[], categories: Category[], q: string) {
  // الاقتراحات بنفس صلة وحد صفحة البحث بالحرف: اللي يظهر هنا يفضل
  // ظاهر بعد الضغط، والمصطلحات من نفس القائمة المفلترة.
  const catText = new Map(categories.map((c) => [c.id, `${c.name.ar} ${c.name.en}`]));
  const scored = products.map((p) => ({ p, r: relevance(p, q, catText.get(p.categoryId) ?? "") })).filter((x) => x.r.matched > 0);
  const floor = relevanceFloor(new Map(scored.map((x) => [x.p.id, x.r])), q);
  const items = scored
    .filter((x) => x.r.strong >= floor)
    // الاقتراحات قائمة زي أي قائمة: المتوفر الأول والنافد آخر حاجة.
    .sort((a, b) => stockRank(a.p) - stockRank(b.p) || b.r.weight - a.r.weight || (b.p.sold30 ?? 0) - (a.p.sold30 ?? 0) || a.p.name.en.localeCompare(b.p.name.en))
    .map((x) => x.p);
  // الأقسام بالكلمات والمرادفات العربية، مش الاستعلام كله كسلسلة واحدة.
  const qWords = wordsOf(q);
  const cats = categories.filter((c) => {
    const text = norm(`${c.name.ar} ${c.name.en}`);
    return qWords.some((w) => fieldWeight(text, [w, ...(aliasOf(w)?.split(" ") ?? [])].filter(Boolean), 6) > 1);
  });
  const terms = Array.from(new Set(items.slice(0, 4).map((p) => p.name.en))).slice(0, 5);
  return { products: items.slice(0, 4), categories: cats, terms };
}

// منتجات مشابهة لصفحة المنتج: نفس القسم الأول، وبعده باقي الأقسام —
// والنافد آخر حاجة في الكل (قرار 2026-12-29)، فمشابه متوفر من قسم تاني
// يتقدّم على مشابه نافد من نفس القسم.
export function relatedFrom(products: Product[], p: Product, limit = 4): Product[] {
  const same = products.filter((x) => x.id !== p.id && x.categoryId === p.categoryId);
  const rest = products.filter((x) => x.categoryId !== p.categoryId);
  return [...same, ...rest]
    .map((x, i) => ({ x, i }))
    .sort((a, b) => stockRank(a.x) - stockRank(b.x) || a.i - b.i)
    .slice(0, limit)
    .map(({ x }) => x);
}
