import type { Category, Product, Variant, L10n } from "../types";

export const categories: Category[] = [
  { id: "protein", slug: "protein", name: { ar: "بروتين", en: "Protein" }, tint: "#e11d48" },
  { id: "creatine", slug: "creatine", name: { ar: "كرياتين", en: "Creatine" }, tint: "#2563eb" },
  { id: "preworkout", slug: "pre-workout", name: { ar: "بري وورك أوت", en: "Pre-workout" }, tint: "#ea580c" },
  { id: "aminos", slug: "aminos", name: { ar: "أحماض أمينية", en: "Amino acids" }, tint: "#7c3aed" },
  { id: "gainers", slug: "mass-gainers", name: { ar: "زيادة وزن", en: "Mass gainers" }, tint: "#0d9488" },
  { id: "vitamins", slug: "vitamins", name: { ar: "فيتامينات", en: "Vitamins" }, tint: "#ca8a04" },
  { id: "fatburn", slug: "fat-burners", name: { ar: "حرق دهون", en: "Fat burners" }, tint: "#dc2626" },
  { id: "accessories", slug: "accessories", name: { ar: "إكسسوارات", en: "Accessories" }, tint: "#475569" },
];

const F = {
  choc: { ar: "شوكولاتة", en: "Chocolate" }, van: { ar: "فانيليا", en: "Vanilla" }, straw: { ar: "فراولة", en: "Strawberry" },
  cookies: { ar: "كوكيز", en: "Cookies & cream" }, unfl: { ar: "بدون نكهة", en: "Unflavored" }, fruit: { ar: "فاكهة", en: "Fruit punch" },
  watermelon: { ar: "بطيخ", en: "Watermelon" }, blue: { ar: "توت أزرق", en: "Blue raspberry" }, lemon: { ar: "ليمون", en: "Lemon" },
  mango: { ar: "مانجو", en: "Mango" },
};
type FK = keyof typeof F;

interface Spec {
  slug: string; ar: string; en: string; cat: string; brand: string; base: number; flavors: FK[]; sizes: [string, number][];
  goals: string[]; badge?: Product["badge"]; compare?: number; sold: number; rating: number; reviews: number;
  servings: string; serving: string; protein?: string; out?: boolean; day: number;
  dAr: string; dEn: string; bAr: string[]; bEn: string[];
  img?: string; // صورة تجريبية للبريفيو المحلي بس (mock) — الإنتاج بياخد صوره من القاعدة
}

const S: Spec[] = [
  { slug: "whey-isolate-2kg", ar: "واي بروتين أيزوليت", en: "Whey Isolate", cat: "protein", brand: "Titan Labs", base: 2650, flavors: ["choc", "van", "straw", "cookies"], sizes: [["900 جم / 2 lb", 0.55], ["2 كجم / 4.4 lb", 1]], goals: ["muscle", "recovery"], badge: "best", sold: 980, rating: 4.8, reviews: 412, servings: "66", serving: "30 g", protein: "27 g", day: 5,
    dAr: "بروتين مصل اللبن المعزول سريع الامتصاص، قليل الدهون والسكر، مناسب بعد التمرين.", dEn: "Fast-absorbing isolated whey, low in fat and sugar. Ideal after training.",
    bAr: ["27 جم بروتين في الاسكوب", "سريع الامتصاص", "قليل اللاكتوز"], bEn: ["27 g protein per scoop", "Fast absorbing", "Low lactose"] },
  { slug: "whey-protein-gold-5lb", ar: "واي بروتين جولد", en: "Whey Protein Gold", cat: "protein", brand: "Titan Labs", base: 1870, compare: 2200, img: "/demo/whey-gold.png", flavors: ["choc", "van", "cookies"], sizes: [["2 lb", 0.5], ["5 lb", 1]], goals: ["muscle"], badge: "sale", sold: 850, rating: 4.7, reviews: 301, servings: "73", serving: "31 g", protein: "24 g", day: 20,
    dAr: "خليط بروتين مصل اللبن بنكهات غنية وقوام ناعم، أساس أي برنامج بناء عضل.", dEn: "A whey blend with rich flavors and smooth texture. The base of any muscle-building plan.",
    bAr: ["24 جم بروتين", "طعم ممتاز", "سعر اقتصادي"], bEn: ["24 g protein", "Great taste", "Value pricing"] },
  { slug: "casein-night-4lb", ar: "زنك جليكونات", en: "Zinc gluconate", cat: "protein", brand: "Titan Labs", base: 1050, compare: 1400, img: "/demo/p1.png", flavors: ["choc", "van"], sizes: [["4 lb", 1]], goals: ["recovery", "muscle"], sold: 210, rating: 4.5, reviews: 88, servings: "56", serving: "34 g", protein: "24 g", day: 40,
    dAr: "بروتين بطيء الهضم يغذي العضلات طول الليل.", dEn: "Slow-digesting protein that feeds your muscles overnight.", bAr: ["هضم بطيء", "مثالي قبل النوم"], bEn: ["Slow release", "Ideal before bed"] },
  { slug: "vegan-protein-2lb", ar: "بروتين نباتي", en: "Plant Protein", cat: "protein", brand: "GreenForce", base: 1500, flavors: ["choc", "van"], sizes: [["2 lb", 1]], goals: ["health", "muscle"], badge: "new", sold: 120, rating: 4.3, reviews: 40, servings: "30", serving: "40 g", protein: "22 g", day: 2,
    dAr: "بروتين من البازلاء والأرز البني، خالٍ من اللاكتوز.", dEn: "Pea and brown-rice protein. Lactose free.", bAr: ["نباتي 100%", "خالٍ من اللاكتوز"], bEn: ["100% plant based", "Lactose free"] },
  { slug: "creatine-monohydrate-500", ar: "كرياتين مونوهيدرات", en: "Creatine Monohydrate", cat: "creatine", brand: "PureMax", base: 750, flavors: ["unfl"], sizes: [["300 جم", 0.65], ["500 جم", 1]], goals: ["muscle", "energy"], badge: "best", sold: 1200, rating: 4.9, reviews: 655, servings: "100", serving: "5 g", day: 8,
    dAr: "الكرياتين الأكثر دراسة لزيادة القوة والأداء. 5 جم يوميًا.", dEn: "The most researched creatine for strength and performance. 5 g daily.", bAr: ["يزيد القوة", "بدون نكهة", "يذوب بسهولة"], bEn: ["Boosts strength", "Unflavored", "Mixes easily"] },
  { slug: "creatine-hcl-120", ar: "كرياتين HCL", en: "Creatine HCL", cat: "creatine", brand: "PureMax", base: 620, flavors: ["unfl"], sizes: [["120 كبسولة", 1]], goals: ["muscle"], sold: 140, rating: 4.4, reviews: 61, servings: "120", serving: "1 cap", day: 60,
    dAr: "كرياتين HCL كبسولات سهلة بدون تحميل.", dEn: "Creatine HCL capsules, no loading phase.", bAr: ["بدون تحميل", "كبسولات سهلة"], bEn: ["No loading", "Easy capsules"] },
  { slug: "pre-workout-blast", ar: "أوبتيمم فيتامين", en: "Optimum Vitamin", cat: "preworkout", brand: "Rage", base: 900, compare: 1250, img: "/demo/p2.png", flavors: ["fruit", "watermelon", "blue"], sizes: [["30 سيرفينج", 1]], goals: ["energy"], badge: "best", sold: 640, rating: 4.6, reviews: 233, servings: "30", serving: "12 g", day: 12,
    dAr: "تركيز وطاقة وانتفاخ عضلي. كافيين 250 مجم.", dEn: "Focus, energy and pump. 250 mg caffeine.", bAr: ["طاقة قوية", "تركيز عالي", "250 مجم كافيين"], bEn: ["Strong energy", "Sharp focus", "250 mg caffeine"] },
  { slug: "pre-workout-stim-free", ar: "بري وورك أوت بدون منبهات", en: "Stim-Free Pre-Workout", cat: "preworkout", brand: "Rage", base: 1100, flavors: ["lemon", "mango"], sizes: [["30 سيرفينج", 1]], goals: ["energy"], badge: "new", sold: 90, rating: 4.2, reviews: 30, servings: "30", serving: "10 g", day: 3,
    dAr: "انتفاخ عضلي وتركيز من غير كافيين، مناسب للتمرين المسائي.", dEn: "Pump and focus with zero caffeine. Great for evening sessions.", bAr: ["بدون كافيين", "مناسب للمساء"], bEn: ["No caffeine", "Evening friendly"] },
  { slug: "bcaa-2-1-1", ar: "BCAA 2:1:1", en: "BCAA 2:1:1", cat: "aminos", brand: "PureMax", base: 780, flavors: ["fruit", "watermelon", "blue", "lemon"], sizes: [["300 جم", 1]], goals: ["recovery"], sold: 410, rating: 4.4, reviews: 150, servings: "30", serving: "10 g", day: 30,
    dAr: "أحماض أمينية متفرعة لدعم التعافي وتقليل الإجهاد العضلي.", dEn: "Branched-chain aminos to support recovery.", bAr: ["يدعم التعافي", "نكهات منعشة"], bEn: ["Supports recovery", "Refreshing flavors"] },
  { slug: "eaa-complete", ar: "EAA كامل", en: "EAA Complete", cat: "aminos", brand: "PureMax", base: 950, flavors: ["fruit", "mango"], sizes: [["30 سيرفينج", 1]], goals: ["recovery", "muscle"], sold: 180, rating: 4.5, reviews: 72, servings: "30", serving: "12 g", day: 25,
    dAr: "كل الأحماض الأمينية الأساسية التسعة.", dEn: "All nine essential amino acids.", bAr: ["9 أحماض أساسية", "يدعم بناء العضل"], bEn: ["9 essentials", "Supports muscle building"] },
  { slug: "glutamine-300", ar: "جلوتامين", en: "L-Glutamine", cat: "aminos", brand: "PureMax", base: 560, flavors: ["unfl"], sizes: [["300 جم", 1]], goals: ["recovery"], sold: 150, rating: 4.3, reviews: 55, servings: "60", serving: "5 g", day: 70,
    dAr: "جلوتامين نقي لدعم التعافي والمناعة.", dEn: "Pure glutamine for recovery and immunity.", bAr: ["نقي 100%", "يدعم المناعة"], bEn: ["100% pure", "Immune support"] },
  { slug: "mass-gainer-12lb", ar: "ماس جينر", en: "Mass Gainer", cat: "gainers", brand: "Titan Labs", base: 2400, compare: 2700, flavors: ["choc", "van", "straw"], sizes: [["6 lb", 0.55], ["12 lb", 1]], goals: ["muscle"], badge: "sale", sold: 520, rating: 4.4, reviews: 190, servings: "16", serving: "334 g", protein: "50 g", day: 18,
    dAr: "سعرات عالية وبروتين وكارب لزيادة الوزن الصحي.", dEn: "High calories, protein and carbs for healthy weight gain.", bAr: ["1250 سعر", "50 جم بروتين"], bEn: ["1250 kcal", "50 g protein"] },
  { slug: "mass-gainer-lean", ar: "جينر نظيف", en: "Lean Gainer", cat: "gainers", brand: "GreenForce", base: 1900, flavors: ["choc", "cookies"], sizes: [["6 lb", 1]], goals: ["muscle"], sold: 130, rating: 4.1, reviews: 44, servings: "20", serving: "230 g", protein: "35 g", day: 55, out: true,
    dAr: "زيادة وزن بسكر أقل وسعرات متوازنة.", dEn: "Weight gain with less sugar and balanced calories.", bAr: ["سكر أقل", "سعرات متوازنة"], bEn: ["Less sugar", "Balanced calories"] },
  { slug: "multivitamin-daily", ar: "مالتي فيتامين يومي", en: "Daily Multivitamin", cat: "vitamins", brand: "VitaLife", base: 420, flavors: ["unfl"], sizes: [["60 قرص", 0.6], ["120 قرص", 1]], goals: ["health"], badge: "best", sold: 700, rating: 4.7, reviews: 280, servings: "60", serving: "1 tab", day: 14,
    dAr: "فيتامينات ومعادن أساسية للرياضيين.", dEn: "Essential vitamins and minerals for athletes.", bAr: ["25 عنصر", "قرص واحد يوميًا"], bEn: ["25 nutrients", "One tab a day"] },
  { slug: "omega-3-fish-oil", ar: "أوميجا 3", en: "Omega-3 Fish Oil", cat: "vitamins", brand: "VitaLife", base: 480, flavors: ["unfl"], sizes: [["90 كبسولة", 1]], goals: ["health", "recovery"], sold: 360, rating: 4.6, reviews: 120, servings: "90", serving: "1 cap", day: 35,
    dAr: "زيت سمك غني بـ EPA وDHA لصحة القلب والمفاصل.", dEn: "Fish oil rich in EPA and DHA for heart and joints.", bAr: ["EPA وDHA", "صحة المفاصل"], bEn: ["EPA & DHA", "Joint health"] },
  { slug: "vitamin-d3-k2", ar: "فيتامين د3 + ك2", en: "Vitamin D3 + K2", cat: "vitamins", brand: "VitaLife", base: 350, flavors: ["unfl"], sizes: [["60 كبسولة", 1]], goals: ["health"], sold: 220, rating: 4.5, reviews: 77, servings: "60", serving: "1 cap", day: 45,
    dAr: "دعم العظام والمناعة.", dEn: "Bone and immune support.", bAr: ["صحة العظام", "مناعة"], bEn: ["Bone health", "Immunity"] },
  { slug: "magnesium-glycinate", ar: "ماغنسيوم جلايسينات", en: "Magnesium Glycinate", cat: "vitamins", brand: "VitaLife", base: 390, flavors: ["unfl"], sizes: [["90 كبسولة", 1]], goals: ["recovery", "health"], badge: "new", sold: 60, rating: 4.4, reviews: 22, servings: "90", serving: "1 cap", day: 4,
    dAr: "ماغنسيوم سهل الامتصاص لنوم أفضل واسترخاء العضلات.", dEn: "Gentle magnesium for better sleep and muscle relaxation.", bAr: ["نوم أفضل", "سهل الامتصاص"], bEn: ["Better sleep", "Easy absorption"] },
  { slug: "fat-burner-thermo", ar: "حارق دهون ثيرمو", en: "Thermo Fat Burner", cat: "fatburn", brand: "Rage", base: 890, flavors: ["unfl"], sizes: [["90 كبسولة", 1]], goals: ["fat", "energy"], sold: 300, rating: 4.1, reviews: 98, servings: "45", serving: "2 caps", day: 22,
    dAr: "تركيبة ثيرموجينيك لدعم حرق الدهون مع الدايت والتمرين.", dEn: "Thermogenic formula supporting fat loss with diet and training.", bAr: ["ثيرموجينيك", "يدعم الطاقة"], bEn: ["Thermogenic", "Energy support"] },
  { slug: "l-carnitine-liquid", ar: "إل كارنيتين سائل", en: "Liquid L-Carnitine", cat: "fatburn", brand: "PureMax", base: 520, flavors: ["lemon", "fruit"], sizes: [["473 مل", 1]], goals: ["fat"], sold: 170, rating: 4.3, reviews: 60, servings: "31", serving: "15 ml", day: 50,
    dAr: "كارنيتين سائل لدعم استخدام الدهون كطاقة.", dEn: "Liquid carnitine for fat-to-energy support.", bAr: ["سريع الامتصاص", "بدون منبهات"], bEn: ["Fast absorbing", "Stimulant free"] },
  { slug: "shaker-700", ar: "شيكر 700 مل", en: "Shaker 700 ml", cat: "accessories", brand: "Titan Labs", base: 120, flavors: [], sizes: [["700 مل", 1]], goals: [], sold: 800, rating: 4.5, reviews: 300, servings: "-", serving: "-", day: 90,
    dAr: "شيكر محكم مع كرة خلط ومقسّم للمكملات.", dEn: "Leak-proof shaker with mixing ball and supplement compartment.", bAr: ["محكم", "سهل التنظيف"], bEn: ["Leak proof", "Easy to clean"] },
  { slug: "lifting-straps", ar: "استرابس رفع", en: "Lifting Straps", cat: "accessories", brand: "Titan Labs", base: 150, flavors: [], sizes: [["مقاس واحد", 1]], goals: [], sold: 200, rating: 4.2, reviews: 45, servings: "-", serving: "-", day: 80,
    dAr: "استرابس قطن سميك لتثبيت القبضة.", dEn: "Thick cotton straps for a locked-in grip.", bAr: ["قبضة ثابتة", "قطن سميك"], bEn: ["Locked grip", "Thick cotton"] },
  { slug: "protein-bar-box", ar: "علبة بروتين بار", en: "Protein Bar Box", cat: "protein", brand: "GreenForce", base: 480, flavors: ["choc", "cookies"], sizes: [["12 قطعة", 1]], goals: ["muscle", "health"], badge: "new", sold: 340, rating: 4.4, reviews: 130, servings: "12", serving: "60 g", protein: "20 g", day: 1,
    dAr: "20 جم بروتين في كل قطعة، سناك سريع.", dEn: "20 g protein per bar. A quick snack.", bAr: ["20 جم بروتين", "جاهز للأكل"], bEn: ["20 g protein", "Grab and go"] },
  { slug: "citrulline-malate", ar: "سيترولين مالات", en: "Citrulline Malate", cat: "preworkout", brand: "PureMax", base: 680, flavors: ["unfl", "watermelon"], sizes: [["250 جم", 1]], goals: ["energy", "recovery"], sold: 110, rating: 4.3, reviews: 36, servings: "40", serving: "6 g", day: 65,
    dAr: "لدعم الانتفاخ العضلي والتحمل.", dEn: "Supports pump and endurance.", bAr: ["انتفاخ عضلي", "تحمل أعلى"], bEn: ["Muscle pump", "Endurance"] },
  { slug: "ashwagandha", ar: "أشواغاندا", en: "Ashwagandha", cat: "vitamins", brand: "VitaLife", base: 410, flavors: ["unfl"], sizes: [["60 كبسولة", 1]], goals: ["health", "recovery"], sold: 95, rating: 4.2, reviews: 28, servings: "60", serving: "1 cap", day: 75,
    dAr: "عشبة تساعد على التوازن والاسترخاء.", dEn: "An adaptogen herb for balance and calm.", bAr: ["يدعم الاسترخاء", "عشبي"], bEn: ["Supports calm", "Herbal"] },
];

const base = new Date("2026-12-01T00:00:00Z").getTime();

export const products: Product[] = S.map((s, i) => {
  const flavors: (L10n | null)[] = s.flavors.length ? s.flavors.map((f) => F[f]) : [null];
  const variants: Variant[] = [];
  s.sizes.forEach(([size, mult], si) => flavors.forEach((fl, fi) => {
    variants.push({
      id: `${s.slug}-${si}-${fi}`, flavor: fl, size,
      price: Math.round((s.base * mult) / 5) * 5, stock: s.out ? 0 : (fi + si) % 5 === 4 ? 0 : 5 + ((i + fi) % 7),
    });
  }));
  const prices = variants.map((v) => v.price);
  const min = Math.min(...prices);
  return {
    id: s.slug, slug: s.slug, name: { ar: s.ar, en: s.en }, categoryId: s.cat, brand: s.brand, price: min,
    image: s.img,
    compareAt: s.compare ? Math.round((s.compare * (min / s.base)) / 5) * 5 : undefined,
    rating: s.rating, reviews: s.reviews, badge: s.badge, goals: s.goals,
    description: { ar: s.dAr, en: s.dEn },
    benefits: s.bAr.map((b, k) => ({ ar: b, en: s.bEn[k] })),
    facts: { servings: s.servings, serving: s.serving, protein: s.protein },
    variants, createdAt: new Date(base - s.day * 86400000).toISOString(), sold: s.sold,
  };
});
