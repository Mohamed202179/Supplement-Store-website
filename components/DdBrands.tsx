import Link from "next/link";

// شريط الماركات من القالب: كارت أبيض بحدود ناعمة، جواه صف بيلف، كل ماركة لوحة شعار
// والاسم العربي تحتها. المقاسات كلها من computed styles القالب (1440 و390).
// الأسماء العربية واللوجوهات اللي موجودة في القالب بس، وأي ماركة عندنا مش في القالب
// بتظهر باسمها زي ما هو — مفيش اسم بيتألف.
const KNOWN: Record<string, { ar: string; logo?: string; color?: string }> = {
  "optimum nutrition": { ar: "أوبتيموم نيوترشن", logo: "https://1000logos.net/wp-content/uploads/2020/09/Optimum-Nutrition-Logo-500x313.png" },
  dymatize: { ar: "دايماتايز", logo: "https://www.google.com/s2/favicons?domain=dymatize.com&sz=256" },
  "red rex": { ar: "ريد ريكس", logo: "https://www.google.com/s2/favicons?domain=eg.bigramylabs.com&sz=256" },
  "crea power": { ar: "كريا باور", color: "#19175e" },
  "yava labs": { ar: "يافا لابس", color: "#1d6fb8" },
  now: { ar: "ناو", logo: "https://www.google.com/s2/favicons?domain=nowfoods.com&sz=256" },
  "farah secrets": { ar: "فرح سيكريتس", color: "#9a7420" },
  evolve: { ar: "إيفولف", color: "#14123a" },
};

export default function DdBrands({ brands, lang, logos }: { brands: string[]; lang: "ar" | "en"; logos?: Record<string, string> }) {
  const ar = lang === "ar";
  const cards = brands.map((b) => {
    const k = KNOWN[b.trim().toLowerCase()];
    // صورة المالك الأول، وبعدها صورة القالب لو موجودة، وبعدها الاسم المكتوب.
    const own = logos?.[b] ?? "";
    return { name: b, ar: k?.ar ?? "", logo: own || k?.logo || "", color: k?.color ?? "" };
  });
  const set = (dup: boolean) => (
    <div className="dd-bm-set" aria-hidden={dup || undefined}>
      {cards.map((c) => (
        <Link key={c.name} href={`/${lang}/collections/all?brand=${encodeURIComponent(c.name)}`} className="dd-bl">
          <span className="dd-bl-plate">
            {c.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.logo} alt={`${c.name} logo`} loading="eager" decoding="async" referrerPolicy="no-referrer" />
            ) : (
              <span className="dd-bl-word" style={c.color ? { color: c.color } : undefined}>{c.name}</span>
            )}
          </span>
          {c.ar ? <small>{c.ar}</small> : null}
        </Link>
      ))}
    </div>
  );
  return (
    <section className="container-x mt-14">
      <h2 className="dd-bs-head">{ar ? "تسوق حسب الماركة" : "Shop by brand"}</h2>
      <div className="dd-bm">
        {/* مدة اللف على نفس سرعة القالب (~29px في الثانية): بتزيد مع عدد الماركات */}
        <div className="dd-bm-track" style={{ animationDuration: `${Math.round(cards.length * 7.5)}s` }}>
          {set(false)}
          {set(true)}
        </div>
      </div>
    </section>
  );
}
