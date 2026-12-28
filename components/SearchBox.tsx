"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { useCatalog } from "./CatalogProvider";
import ProductImage from "./ProductImage";
import { money, t } from "@/lib/format";
import { useTr } from "./TextProvider";
import type { Category, Lang, Product } from "@/lib/types";

type Res = { products: Product[]; categories: Category[]; terms: string[] };

export default function SearchBox({ lang, autoFocus = false }: { lang: Lang; autoFocus?: boolean }) {
  const tr = useTr();
  const { suggest } = useCatalog();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Res | null>(null);
  const [resFor, setResFor] = useState("");
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const panelId = useId().replace(/[^a-zA-Z0-9]/g, "");

  useEffect(() => {
    if (q.trim().length < 2) { setRes(null); return; }
    const id = setTimeout(async () => {
      setRes(suggest(q.slice(0, 60))); setResFor(q); setOpen(true);
    }, 180);
    return () => clearTimeout(id);
  }, [q]);
  useEffect(() => {
    const f = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", f); return () => document.removeEventListener("mousedown", f);
  }, []);

  const go = (e?: React.FormEvent) => { e?.preventDefault(); if (q.trim()) { setOpen(false); router.push(`/${lang}/search/?q=${encodeURIComponent(q.trim())}`); } };

  return (
    <div ref={box} className="relative w-full">
      <form onSubmit={go} role="search" className="relative">
        <input value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => res && setOpen(true)} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }} autoFocus={autoFocus} aria-expanded={open && !!res} aria-controls={panelId} aria-autocomplete="list"
          type="search" name="q" autoComplete="off" aria-label={tr("search", lang)} placeholder={tr("search", lang)} className="w-full rounded-full border-0 bg-white py-2.5 ps-4 pe-20 text-sm text-neutral-900 outline-none ring-2 ring-transparent focus:ring-brand-accent" />
        {q && <button type="button" aria-label={lang === "ar" ? "مسح البحث" : "Clear search"} onClick={() => { setQ(""); setRes(null); }} className="absolute end-11 top-1/2 -translate-y-1/2 text-neutral-400"><X size={16} /></button>}
        <button aria-label={tr("search", lang)} className="absolute end-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-brand-600 text-white"><Search size={16} /></button>
      </form>
      {open && res && resFor === q && (
        <div id={panelId} className="absolute inset-x-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border bg-white p-4 text-neutral-900 shadow-2xl md:min-w-[640px] md:end-0 md:start-auto">
          <button onClick={go} className="mb-3 block w-full text-start text-sm font-bold text-brand-600">{tr("searchFor", lang)} &quot;{q}&quot;</button>
          <div className={`grid gap-4 ${res.terms.length && res.categories.length ? "md:grid-cols-[1fr_2fr_1fr]" : res.terms.length || res.categories.length ? "md:grid-cols-[1fr_2fr]" : ""}`}>
            {res.terms.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-extrabold uppercase text-neutral-500">{tr("suggestions", lang)}</h4>
              <ul className="space-y-1 text-sm">{res.terms.map((s) => <li key={s}><Link onClick={() => setOpen(false)} href={`/${lang}/search/?q=${encodeURIComponent(s)}`} className="hover:underline">{s}</Link></li>)}</ul>
            </div>
            )}
            <div>
              <h4 className="mb-2 text-xs font-extrabold uppercase text-neutral-500">{tr("products", lang)}</h4>
              <ul className="space-y-2">
                {res.products.map((p) => (
                  <li key={p.id}><Link onClick={() => setOpen(false)} href={`/${lang}/products/${p.slug}/`} className="flex items-center gap-3 rounded-lg p-1 hover:bg-neutral-50">
                    <ProductImage p={p} size="card" className="h-12 w-12 shrink-0 rounded [&>span:not(.img-skel)]:hidden" />
                    <span className="flex-1 text-sm font-semibold">{t(p.name, lang)}</span><span className="text-sm font-bold">{money(p.price, lang)}</span>
                  </Link></li>
                ))}
                {res.products.length === 0 && <li className="text-sm text-neutral-500">{tr("noResults", lang)}</li>}
              </ul>
            </div>
            {res.categories.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-extrabold uppercase text-neutral-500">{tr("collections", lang)}</h4>
              <ul className="space-y-1 text-sm">{res.categories.map((c) => <li key={c.id}><Link onClick={() => setOpen(false)} href={`/${lang}/collections/${c.slug}/`} className="hover:underline">{t(c.name, lang)}</Link></li>)}</ul>
            </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
