import type { SiteStat } from "@/lib/site";

// كروت الأرقام من القالب: ٣ كروت على الديسكتوب (428×171، gap 14، radius 22)
// واتنين + واحد بعرض السطر على الموبايل (176×106). الرقم كبير 37.6/800 والنص تحته 14.72.
// الرقم بيتعرض من إعدادات الموقع زي ما هي؛ ولو لسه متسجّلش (صفر) بيتعرض «—»
// بدل ما نكتب رقم مش بتاعنا.
const PLACEHOLDER_LABELS = {
  ar: ["منتج أصلي مختار", "عميل في رحلته معانا", "متوسط تقييم العملاء"],
  en: ["Authentic product", "Customers on the journey", "Average customer rating"],
};

export default function DdStats({ stats, lang }: { stats: SiteStat[]; lang: "ar" | "en" }) {
  const ar = lang === "ar";
  const list = stats.length > 0
    ? stats.map((st) => ({
        value: st.value,
        decimals: st.decimals,
        suffix: (ar ? st.suffix.ar : st.suffix.en) || "",
        label: (ar ? st.label.ar : st.label.en) || "",
      }))
    : PLACEHOLDER_LABELS[lang].map((label) => ({ value: 0, decimals: 0, suffix: "", label }));

  return (
    <section className="container-x mt-14">
      <div className="dd-stats">
        {list.map((c, i) => (
          <div key={i} className="dd-stat">
            <strong>
              {/* bdi + dir=ltr: الأرقام العربية بتترتب من الشمال لليمين زي ما هي مكتوبة،
                  فـ «٥٠٬٠٠٠+» بتطلع صح مش «+٠٬٠٠٠» */}
              <bdi dir="ltr">
                {c.value > 0
                  ? `${c.value.toLocaleString(ar ? "ar-EG" : "en-US", { minimumFractionDigits: c.decimals, maximumFractionDigits: c.decimals })}${c.suffix}`
                  : "—"}
              </bdi>
            </strong>
            <span>{c.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
