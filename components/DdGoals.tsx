import IntentLink from "./IntentLink";

// قسم «حسب هدفك» — نسخة طبق الأصل من القالب الجديد (بانر + ٦ كروت).
// الصور من نفس مصدر القالب (Unsplash) عشان الشكل يبقى واحد.

const img = (id: string, w = 900) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

const BANNER_IMG = "1548690312-e3b507d8c110";

type GoalCard = {
  key: string; // مفتاح الهدف على الموقع (بيستخدم في فلتر ?goal=)
  label: string;
  labelEn: string;
  text: string;
  textEn: string;
  icon: keyof typeof ICONS;
  image: string;
};

const CARDS: GoalCard[] = [
  { key: "muscle", label: "بناء عضلي", labelEn: "Muscle Building", text: "ابني عضل صافي وزود قوتك", textEn: "Build lean muscle and get stronger", icon: "muscle", image: "1526506118085-60ce8714f8c5" },
  { key: "muscle", label: "قوة", labelEn: "Strength", text: "أداء أعلى في كل تمرينة", textEn: "Perform stronger in every workout", icon: "strength", image: "1517836357463-d25dfeac3438" },
  { key: "energy", label: "طاقة وتركيز", labelEn: "Energy & Focus", text: "طاقة وتركيز طول اليوم", textEn: "Stay energized and focused all day", icon: "energy", image: "1599058917212-d750089bc07e" },
  { key: "fat", label: "خسارة وزن", labelEn: "Weight Loss", text: "احرق سعرات ووصل لهدفك", textEn: "Burn calories and reach your goals", icon: "flame", image: "1552674605-db6ffd4facb5" },
  { key: "recovery", label: "استشفاء", labelEn: "Recovery", text: "استشفى أسرع وقلل الإصابات", textEn: "Recover faster and prevent injuries", icon: "recovery", image: "1544367567-0f2fcb009e0b" },
  { key: "health", label: "صحة عامة", labelEn: "General Health", text: "ادعم صحتك وتوازنك اليومي", textEn: "Support your overall well-being", icon: "health", image: "1512621776951-a57141f2eefd" },
];

const ICONS = {
  muscle: <><path d="M6.5 12.5a4.5 4.5 0 1 1 6.4-4.1l3.4-2.7a2.2 2.2 0 0 1 3.2 2.4l-.8 3.4a7 7 0 0 1-6.8 5.5H9a4.2 4.2 0 0 1-2.5-4.5Z" /><path d="M6.5 12.5 4 18a2 2 0 0 0 3.6 1.7L9 17" /></>,
  strength: <><path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11" /></>,
  energy: <path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2Z" />,
  flame: <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-2.5-5.5C15 8 13.5 6.5 13 4c-3 2-5 4.8-5 8-1-.7-1.7-1.7-2-3-1.2 1.4-2 3.4-2 6a7 7 0 0 0 8 7Z" />,
  recovery: <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3Z" />,
  health: <><path d="M12 20.5S3.5 15.4 3.5 9.6A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 8.5 3.6c0 5.8-8.5 10.9-8.5 10.9Z" /><path d="M6 12h3l1.5-3 2.5 5 1.5-2H18" /></>,
};

function GoalIcon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

export default function DdGoals({ lang, availableGoals }: { lang: string; availableGoals?: string[] }) {
  const ar = lang === "ar";
  const cards = availableGoals ? CARDS.filter((c) => availableGoals.includes(c.key)) : CARDS;
  if (!cards.length) return null;
  return (
    <section className="dd-goals">
      <div className="dd-goal-banner">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={img(BANNER_IMG, 1400)}
          srcSet={[480, 800, 1200, 1400].map((w) => `${img(BANNER_IMG, w)} ${w}w`).join(", ")}
          sizes="(max-width: 1400px) 90vw, 1260px"
          alt="" aria-hidden="true"
          loading="lazy"
          decoding="async"
          width={1400}
          height={2100}
        />
        <div className="dd-goal-copy">
          <p className="dd-goal-eyebrow">{ar ? "حسب هدفك" : "By Your Goal"}</p>
          <h2>{ar ? "قولنا عايز توصل لإيه" : "Tell Us Where You Want to Get"}</h2>
          <p>{ar ? "ترشيحات مخصصة ومنتجات مناسبة لهدفك." : "Personalized recommendations and the right products for your goal."}</p>
          <a href="#dd-goals" className="dd-goal-btn">
            {ar ? "اختر هدفك" : "Choose Your Goal"} <span aria-hidden="true">{ar ? "←" : "→"}</span>
          </a>
        </div>
      </div>

      <div className="dd-goal-grid" id="dd-goals">
        {cards.map((c) => (
          <IntentLink prefetch={false} key={c.label} href={`/${lang}/collections/all?goal=${c.key}`} className="dd-goal-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img(c.image, 1000)}
              srcSet={[320, 480, 800, 1200].map((w) => `${img(c.image, w)} ${w}w`).join(", ")}
              sizes="(max-width: 700px) 45vw, (max-width: 1400px) 30vw, 400px"
              alt=""
              loading="lazy"
              decoding="async"
              width={900}
              height={600}
            />
            <span className="dd-goal-icon"><GoalIcon name={c.icon} /></span>
            <strong>{ar ? c.label : c.labelEn}</strong>
            <span className="dd-goal-text">{ar ? c.text : c.textEn}</span>
            <span className="dd-goal-arrow" aria-hidden="true">{ar ? "←" : "→"}</span>
          </IntentLink>
        ))}
      </div>
    </section>
  );
}
