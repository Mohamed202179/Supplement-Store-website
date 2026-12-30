// قسم «آراء حقيقية» من القالب: عنوان، كروت فيها نجوم والرأي والاسم والمدينة
// وسطر «اشترى: … · عملية شراء موثقة»، ولينك «كل الآراء».
// المقاسات من computed styles القالب (1440 و390). القسم ما يظهرش خالص لو مفيش آراء.
import Link from "next/link";
import type { Lang } from "@/lib/types";
import type { SiteReview } from "@/lib/reviews";
import { num } from "@/lib/format";

export default function DdReviews({ lang, reviews }: { lang: Lang; reviews: SiteReview[] }) {
  const ar = lang === "ar";
  const Arrow = ar ? "←" : "→";
  return (
    <section className="dd-rev">
      <div className="dd-rev-in">
        <div className="dd-rev-head">
          <div><h2>{ar ? "آراء حقيقية" : "Real reviews"}</h2></div>
          <Link prefetch={false} className="dd-rev-link" href={`/${lang}/reviews`}>{ar ? "كل الآراء" : "All reviews"} <span aria-hidden="true">{Arrow}</span></Link>
        </div>
        {reviews.length === 0 ? (
          // مفيش آراء: القسم بيفضل ظاهر بعنوانه ولينكه، وبسطر واحد مكان الكروت.
          <p className="dd-rev-empty">{ar ? "لسه مفيش آراء متسجلة." : "No reviews recorded yet."}</p>
        ) : (
        <div className="dd-rev-grid">
          {reviews.slice(0, 2).map((r) => (
            <article key={r.id} className="dd-rev-card">
              <span className="dd-rev-stars" role="img" aria-label={ar ? `${num(r.rating, lang)} من ${num(5, lang)}` : `${r.rating} out of 5`}><span aria-hidden="true">{"★".repeat(r.rating)}</span></span>
              <p>{r.text}</p>
              <footer>
                <strong>{r.name}</strong>{r.city ? <> · {r.city}</> : null}
                {r.product || r.verified ? (
                  <>
                    <br />
                    <small className="dd-rev-muted">
                      {r.product ? <>{ar ? "اشترى: " : "Bought: "}{r.product}</> : null}
                      {r.product && r.verified ? " · " : null}
                      {r.verified ? (ar ? "عملية شراء موثقة" : "Verified purchase") : null}
                    </small>
                  </>
                ) : null}
              </footer>
            </article>
          ))}
        </div>
        )}
        <div className="dd-rev-more">
          <Link prefetch={false} className="dd-rev-btn" href={`/${lang}/reviews`}>{ar ? "المزيد من آراء العملاء" : "More customer reviews"}</Link>
        </div>
      </div>
    </section>
  );
}
