"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cardCandidates, cardSrcSet } from "@/lib/images";
import type { Lang } from "@/lib/types";

// صورة القسم: نسخة الكارت (600) بدل الأصل 1200 اللي كان بيتنزّل كامل،
// وlazy لأن القسم ده تحت الهيرو. لو النسخة مش موجودة بترجع للأصل في صمت،
// ونفس الشكل القديم (تدرّج) لو القسم ملوش صورة أصلاً.
export default function CategoryTile({ href, img, label, lang, tint }: { href: string; img?: string; label: string; lang: Lang; tint: string }) {
  const candidates = img ? cardCandidates(img) : [];
  const srcSet = img ? cardSrcSet(img) : undefined;
  const [attempt, setAttempt] = useState(0);
  const src = candidates[Math.min(attempt, candidates.length - 1)];
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  return (
    <Link prefetch={false} href={href} className="lift group relative flex aspect-[4/3] items-end overflow-hidden rounded-xl p-4 text-white"
      style={src ? undefined : { background: `linear-gradient(135deg, ${tint}, #111)` }}>
      {src ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" loading="lazy" decoding="async" {...(attempt === 0 && srcSet ? { srcSet, sizes: "(min-width: 640px) 25vw, 50vw" } : {})}
            onError={() => setAttempt((n) => (n < candidates.length - 1 ? n + 1 : n))}
            className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.20) 0%, rgba(0,0,0,0.55) 45%, rgba(0,0,0,0.80) 100%)" }} />
        </>
      ) : null}
      <span className="absolute -bottom-8 -end-8 h-28 w-28 rounded-full bg-white/10 transition duration-500 group-hover:scale-[2]" />
      <span className="relative text-lg font-black">{label}</span>
      <Arrow className="absolute end-3 top-3 opacity-70 transition group-hover:translate-x-1" size={18} />
    </Link>
  );
}
