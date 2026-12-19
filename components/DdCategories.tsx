"use client";
import Link from "next/link";
import { useRef } from "react";
import { num } from "@/lib/format";
import type { Lang } from "@/lib/types";

export type DdCategoryCard = { href: string; label: string; count: number; img?: string };

// الأقسام بتصميم القالب الجديد: كارت أبيض، صورة القسم جوه دايرة منقّطة،
// اسم القسم وعدد المنتجات تحته، وزرار دايروي في الكورة.
// البيانت كلها من المتجر نفسه (أقسامه وأعداد منتجاته وصوره)، والتصميم بس هو اللي جاي من القالب.
export default function DdCategories({ lang, title, linkHref, linkLabel, cards }: {
  lang: Lang; title: string; linkHref: string; linkLabel: string; cards: DdCategoryCard[];
}) {
  const ar = lang === "ar";
  const rail = useRef<HTMLDivElement>(null);
  if (!cards.length) return null;
  return (
    <section className="dd-cats">
      <div className="dd-cats-head">
        <h2>{title}</h2>
        <Link href={linkHref} className="dd-cats-link">
          {linkLabel} <span aria-hidden="true">{ar ? "←" : "→"}</span>
        </Link>
      </div>
      <div className="dd-cat-rail" ref={rail} aria-label={ar ? "أقسام قابلة للسحب" : "Swipeable categories"}>
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="dd-cat-card">
            <span className="dd-cat-stage" aria-hidden="true">
              <span className="dd-cat-ring" />
              {c.img ? (
                <img className="dd-cat-img" src={c.img} alt="" loading="lazy" decoding="async" />
              ) : (
                <span className="dd-cat-letter">{c.label.trim().charAt(0)}</span>
              )}
            </span>
            <span className="dd-cat-foot">
              <span className="dd-cat-text">
                <strong>{c.label}</strong>
                <small>{num(c.count, lang)} {ar ? (c.count === 1 ? "منتج" : "منتجات") : (c.count === 1 ? "product" : "products")}</small>
              </span>
              <span className="dd-cat-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={ar ? "M20 12H5" : "M4 12h15"} />
                  <path d={ar ? "m11 6-6 6 6 6" : "m13 6 6 6-6 6"} />
                </svg>
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
