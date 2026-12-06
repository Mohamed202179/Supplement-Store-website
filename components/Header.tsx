"use client";
import { useEffect, useState } from "react";
import { useExit } from "./useExit";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShoppingBag, X, Search, User } from "lucide-react";
import SearchBox from "./SearchBox";
import ProgressBar from "./ProgressBar";
import { useCart } from "./CartProvider";
import { tr } from "@/lib/i18n";
import { t } from "@/lib/format";
import type { Category, Lang } from "@/lib/types";
import type { StoreBrand } from "@/lib/brand";

export default function Header({ lang, brand, cats }: { lang: Lang; brand: StoreBrand; cats: Category[] }) {
  const [menu, setMenu] = useState(false);
  const [s, setS] = useState(false);
  const cart = useCart();
  const m = useExit(menu, 280);
  const [scrolled, setScrolled] = useState(false);
  const [hide, setHide] = useState(false);
  useEffect(() => {
    let last = window.scrollY, raf = 0;
    const f = () => { raf = 0; const y = window.scrollY, d = y - last; setScrolled(y > 8); if (y < 120) setHide(false); else if (d > 8) setHide(true); else if (d < -8) setHide(false); if (Math.abs(d) > 8) last = y; };
    const on = () => { if (!raf) raf = requestAnimationFrame(f); };
    window.addEventListener("scroll", on, { passive: true }); return () => window.removeEventListener("scroll", on);
  }, []);
  const path = usePathname() || `/${lang}`;
  const other = lang === "ar" ? "en" : "ar";
  const switchHref = path.replace(/^\/(ar|en)/, `/${other}`);
  const nav = [
    { href: `/${lang}/collections/all`, label: tr("all", lang) },
    ...cats.slice(0, 5).map((c) => ({ href: `/${lang}/collections/${c.slug}`, label: t(c.name, lang) })),
    { href: `/${lang}/about`, label: tr("about", lang) },
    { href: `/${lang}/stores`, label: tr("stores", lang) },
  ];
  return (
    <>
      <div className="marquee plain bg-brand-accent py-1.5 text-xs font-bold text-black" aria-label={t(brand.announce ?? tr("announce", lang), lang)}>
        <div className="marquee-track" style={{ animationDuration: "40s" }}>{Array.from({ length: 12 }).map((_, i) => <span key={i} aria-hidden={i > 0} className="shrink-0 whitespace-nowrap px-8">{t(brand.announce ?? tr("announce", lang), lang)} <span className="opacity-40">✦</span></span>)}</div>
      </div>
      <header className={`sticky top-0 z-40 text-white transition-all duration-300 ease-out ${scrolled ? "bg-brand-darker/95 shadow-lg backdrop-blur" : "bg-brand-darker"} ${hide && !s && !menu ? "-translate-y-full" : "translate-y-0"}`}>
        <div className="container-x flex h-16 items-center gap-3">
          <button className="lg:hidden" aria-label="menu" onClick={() => setMenu(true)}><Menu /></button>
          <Link href={`/${lang}`} className="flex items-center gap-2">
            {brand.logo
              ? <img src={brand.logo.mark} alt={t(brand.name, lang)} width={66} height={28} className="h-7 w-auto" />
              : <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-accent text-lg font-black text-black">{brand.logoLetter}</span>}
            <span className="text-lg font-black tracking-tight">{t(brand.name, lang)}</span>
          </Link>
          <nav className="mx-4 hidden items-center gap-5 text-sm font-semibold lg:flex">
            {nav.slice(0, 7).map((n) => <Link key={n.href} href={n.href} className="relative whitespace-nowrap text-white/80 transition hover:text-white after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:origin-center after:scale-x-0 after:bg-brand-accent after:transition-transform hover:after:scale-x-100">{n.label}</Link>)}
          </nav>
          <div className="ms-auto hidden max-w-sm flex-1 md:block"><SearchBox lang={lang} /></div>
          <button className="ms-auto md:hidden" aria-label="search" onClick={() => setS((v) => !v)}><Search size={22} /></button>
          <Link href={switchHref} className="rounded border border-white/30 px-2 py-1 text-xs font-bold hover:bg-white/10">{other === "en" ? "EN" : "عربي"}</Link>
          <Link href={`/${lang}/account`} className="transition hover:text-brand-accent" aria-label={lang === "ar" ? "حسابي" : "My account"}><User size={22} /></Link>
          <button className="relative transition active:scale-90" aria-label="cart" data-cart-icon onClick={() => cart.setOpen(true)}>
            <span key={cart.count} className={cart.count > 0 ? "cart-bump" : "inline-flex"}><ShoppingBag size={24} /></span>
            {cart.count > 0 && <span key={cart.count} className="badge-pop absolute -end-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-accent px-1 text-[11px] font-black text-black">{cart.count}</span>}
          </button>
        </div>
        {s && <div className="container-x pop-in pb-3 md:hidden"><SearchBox lang={lang} autoFocus /></div>}
        <ProgressBar />
      </header>
      {m.mounted && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className={`absolute inset-0 bg-black/50 ${m.closing ? "fade-out" : "fade-in"}`} onClick={() => setMenu(false)} />
          <div className={`${m.closing ? "drawer-out" : "drawer"} absolute inset-y-0 start-0 w-72 overflow-y-auto bg-white p-5`} style={{ ["--from" as string]: lang === "ar" ? "100%" : "-100%" }}>
            <button className="mb-4" aria-label="close" onClick={() => setMenu(false)}><X /></button>
            <ul className="space-y-1">
              {nav.map((n, i) => <li key={n.href} className="item-in" style={{ animationDelay: `${120 + i * 45}ms` }}><Link onClick={() => setMenu(false)} href={n.href} className="block rounded-lg px-3 py-3 font-bold transition active:scale-95 active:bg-neutral-100 hover:bg-neutral-100">{n.label}</Link></li>)}
              <li><Link onClick={() => setMenu(false)} href={`/${lang}/contact`} className="block rounded-lg px-3 py-3 font-bold hover:bg-neutral-100">{tr("contact", lang)}</Link></li>
              <li><Link onClick={() => setMenu(false)} href={`/${lang}/faq`} className="block rounded-lg px-3 py-3 font-bold hover:bg-neutral-100">{tr("faq", lang)}</Link></li>
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
