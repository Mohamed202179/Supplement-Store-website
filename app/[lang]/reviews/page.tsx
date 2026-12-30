import { notFound } from "next/navigation";
import Link from "next/link";
import { getSiteContent } from "@/lib/site";
import { isLang } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { num, t } from "@/lib/format";
import { shareMeta } from "@/lib/seo";

// صفحة «كل الآراء»: نفس كروت قسم «آراء حقيقية» بس كلها.
// بتقرأ من نفس مصدر القسم (آراء المالك). فاضية = رسالة قصيرة، مفيش كروت متألفة.
export const revalidate = 60;

export async function generateMetadata({ params }: { params: { lang: string } }) {
  const lang: Lang = isLang(params.lang) ? params.lang : "ar";
  const site = await getSiteContent();
  const title = lang === "ar" ? "آراء العملاء" : "Customer reviews";
  const desc = lang === "ar" ? `آراء حقيقية من عملاء ${t(site.storeName, lang)} اللي اشتروا من المتجر.` : `Real reviews from ${t(site.storeName, lang)} customers who bought from the store.`;
  const meta = shareMeta(lang, `${title} | ${t(site.storeName, lang)}`, desc, "reviews", undefined, "website", t(site.storeName, lang));
  // آراء فاضية: برّه الفهرسة لحد ما تتملي (نفس قاعدة الـsitemap).
  return site.reviews.length ? meta : { ...meta, robots: { index: false, follow: true } };
}

export default async function ReviewsPage({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang as Lang;
  const ar = lang === "ar";
  const site = await getSiteContent();
  const reviews = site.reviews;
  return (
    <section className="dd-rev">
      <div className="dd-rev-in">
        <div className="dd-rev-head">
          <div>
            <h1 className="h-section">{ar ? "آراء العملاء" : "Customer reviews"}</h1>
            <p className="dd-rev-sub">{ar ? "آراء حقيقية من عملاء اشتروا من ديلي دوز." : "Real words from customers who bought from Daily Dose."}</p>
          </div>
          <Link prefetch={false} className="dd-rev-link" href={`/${lang}`}>{ar ? "الرئيسية" : "Home"} <span aria-hidden="true">{ar ? "←" : "→"}</span></Link>
        </div>
        {reviews.length === 0 ? (
          <div className="dd-rev-empty">
            <p>{ar ? "أول آراء العملاء هتظهر هنا أول ما تتسجل." : "Customer reviews will appear here as soon as they come in."}</p>
            <Link prefetch={false} className="btn btn-primary" href={`/${lang}/collections/all`}>{ar ? "اتفرج على المنتجات" : "Browse the products"}</Link>
          </div>
        ) : (
          <div className="dd-rev-grid">
            {reviews.map((r) => (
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
      </div>
    </section>
  );
}
