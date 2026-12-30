"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { useCatalog } from "./CatalogProvider";
import ProductImage from "./ProductImage";
import { money, num, t } from "@/lib/format";
import { useTr } from "./TextProvider";
import type { Category, Lang, Product } from "@/lib/types";
import { pickVariant } from "@/lib/variantPick";

type Res = { products: Product[]; categories: Category[]; terms: string[] };

export default function SearchBox({ lang, autoFocus = false }: { lang: Lang; autoFocus?: boolean }) {
  const tr = useTr();
  const { suggest } = useCatalog();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Res | null>(null);
  const [resFor, setResFor] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelId = useId().replace(/[^a-zA-Z0-9]/g, "");

  useEffect(() => {
    if (q.trim().length < 2) { setRes(null); return; }
    const id = setTimeout(async () => {
      setRes(suggest(q.slice(0, 60))); setResFor(q); setOpen(true); setActive(-1);
    }, 180);
    return () => clearTimeout(id);
  }, [q]);
  // الاقتراح النشط بالأسهم يفضل باين جوه اللوحة القابلة للسكرول.
  useEffect(() => {
    if (active < 0) return;
    document.getElementById(`${panelId}-p${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, panelId]);
  useEffect(() => {
    const f = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", f); return () => document.removeEventListener("mousedown", f);
  }, []);

  // حد بحث موحد ٦٠ حرفًا للاقتراحات والإرسال والحقل نفسه.
  const go = (e?: React.FormEvent) => { e?.preventDefault(); const query = q.trim().slice(0, 60); if (query) { setOpen(false); router.push(`/${lang}/search/?q=${encodeURIComponent(query)}`); } };

  return (
    <div ref={box} className="relative w-full" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <form onSubmit={go} role="search" className="relative">
        <input ref={inputRef} value={q} maxLength={60} onChange={(e) => setQ(e.target.value.slice(0, 60))} onFocus={() => res && setOpen(true)} onKeyDown={(e) => {
            if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); setActive(-1); return; }
            const items = open && res && resFor === q ? res.products : [];
            if (e.key === "ArrowDown" && items.length) { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
            else if (e.key === "ArrowUp" && items.length) { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
            else if (e.key === "Enter" && active >= 0 && items[active]) { e.preventDefault(); setOpen(false); router.push(`/${lang}/products/${items[active].slug}/`); }
          }} autoFocus={autoFocus}
          type="search" name="q" autoComplete="off" role="combobox" aria-autocomplete="list" aria-label={tr("search", lang)} aria-expanded={open && !!res && resFor === q} aria-controls={open && res && resFor === q ? panelId : undefined} aria-activedescendant={active >= 0 ? `${panelId}-p${active}` : undefined} placeholder={tr("search", lang)} className="w-full rounded-full border-0 bg-white py-2.5 ps-4 pe-24 text-base text-neutral-900 outline-none ring-2 ring-transparent focus:ring-brand-accent" />
        {q && <button type="button" aria-label={lang === "ar" ? "مسح البحث" : "Clear search"} onClick={() => { setQ(""); setRes(null); inputRef.current?.focus(); }} className="absolute end-11 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-neutral-600"><X size={16} /></button>}
        <button aria-label={tr("search", lang)} className="absolute end-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-brand-600 text-white"><Search size={16} /></button>
      </form>
      <p aria-live="polite" className="sr-only">{open && res && resFor === q ? (lang === "ar" ? `${num(res.products.length, lang)} نتيجة بحث` : `${num(res.products.length, lang)} search results`) : ""}</p>
      {open && res && resFor === q && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border bg-white p-4 text-neutral-900 shadow-2xl md:min-w-[640px] md:end-0 md:start-auto">
          <button onClick={go} className="mb-3 flex min-h-11 w-full items-center text-start text-sm font-bold text-brand-600">{tr("searchFor", lang)} &quot;{q}&quot;</button>
          <div className={`grid gap-4 ${res.terms.length && res.categories.length ? "md:grid-cols-[1fr_2fr_1fr]" : res.terms.length || res.categories.length ? "md:grid-cols-[1fr_2fr]" : ""}`}>
            {res.terms.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-extrabold uppercase text-neutral-500">{tr("suggestions", lang)}</p>
              <ul className="space-y-1 text-sm">{res.terms.map((s) => <li key={s}><Link prefetch={false} onClick={() => setOpen(false)} href={`/${lang}/search/?q=${encodeURIComponent(s)}`} className="flex min-h-11 items-center hover:underline">{s}</Link></li>)}</ul>
            </div>
            )}
            <div>
              <p className="mb-2 text-xs font-extrabold uppercase text-neutral-500">{tr("products", lang)}</p>
              <ul id={panelId} role="listbox" aria-label={tr("products", lang)} className="space-y-2">
                {res.products.map((p, pi) => (
                  <li key={p.id} id={`${panelId}-p${pi}`} role="option" aria-selected={active === pi}><Link prefetch={false} onClick={() => setOpen(false)} onMouseEnter={() => setActive(pi)} href={`/${lang}/products/${p.slug}/`} className={`flex min-h-11 items-center gap-3 rounded-lg p-1.5 hover:bg-neutral-50 ${active === pi ? "bg-neutral-100" : ""}`}>
                    <ProductImage p={p} size="card" sizes="48px" className="h-12 w-12 shrink-0 rounded [&>span:not(.img-skel)]:hidden" />
                    <span className="flex-1 text-sm font-semibold">{t(p.name, lang)}</span>{/* نفس سعر الكارت/صفحة المنتج: أرخص نوع متاح، مش أرخص نوع نافد. */}
                    <span className="text-sm font-bold">{money(pickVariant(p)?.price ?? p.price, lang)}</span>
                  </Link></li>
                ))}
                {res.products.length === 0 && <li className="text-sm text-neutral-500">{tr("noResults", lang)}</li>}
              </ul>
            </div>
            {res.categories.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-extrabold uppercase text-neutral-500">{tr("collections", lang)}</p>
              <ul className="space-y-1 text-sm">{res.categories.map((c) => <li key={c.id}><Link prefetch={false} onClick={() => setOpen(false)} href={`/${lang}/collections/${c.slug}/`} className="flex min-h-11 items-center hover:underline">{t(c.name, lang)}</Link></li>)}</ul>
            </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
