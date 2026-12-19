"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ShoppingBag, Search, User, Globe } from "lucide-react";
import SearchBox from "./SearchBox";
import { useCart } from "./CartProvider";
import { useTr } from "./TextProvider";
import { t } from "@/lib/format";
import type { Lang } from "@/lib/types";
import type { StoreBrand } from "@/lib/brand";
import type { ResolvedLink } from "@/lib/links";

// شكل تبديل اللغة في أول القائمة الجانبية. التلاتة متبنية كلهم، واللي بيظهر على
// الموقع هو الرقم اللي هنا. (1 = بيل اللغة، 2 = AR|EN، 3 = صف بأيقونة وشيب)
const DD_LANG_VARIANT: 1 | 2 | 3 = 1;

// هيدر ديلي دوز: تصميم القالب الجديد (شريط عائم + بحث بأيقونة + قائمة منسدلة)،
// وبنفس لينكات الموقع وتبديل اللغة والحساب والسلة بتاعة الموقع ده.
// بيتركّب لبراند daily_dose بس؛ باقي البراندات بتفضل على Header.tsx القديم.
export default function DdHeader({ lang, brand, nav }: { lang: Lang; brand: StoreBrand; nav: ResolvedLink[] }) {
  const tr = useTr();
  const cart = useCart();
  const path = usePathname() || `/${lang}`;
  const [menu, setMenu] = useState(false);
  const [s, setS] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 8);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  // أي تنقل بين الصفحات بيقفل القائمة والبحث
  useEffect(() => { setMenu(false); setS(false); }, [path]);
  // الشريط العايم تحت على الموبايل بيفتح نفس قايمة الهيدر
  useEffect(() => {
    const f = () => setMenu((m) => !m);
    window.addEventListener("dd:menu", f);
    return () => window.removeEventListener("dd:menu", f);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [menu]);

  const other: Lang = lang === "ar" ? "en" : "ar";
  const switchHref = path.replace(/^\/(ar|en)/, `/${other}`);
  // نفس المسار باللغة التانية (للمفتاح المقسوم AR|EN)
  const restPath = path.replace(/^\/(ar|en)/, "") || "/";
  const hrefAr = `/ar${restPath}`;
  const hrefEn = `/en${restPath}`;
  const announce = t(brand.announce ?? tr("announce", lang), lang);
  const accountLabel = lang === "ar" ? "حسابي" : "My account";

  return (
    <>
      <div className="dd-announce" aria-label={announce}>
        <div className="dd-announce-track">
          {Array.from({ length: 8 }).map((_, i) => (
            <span key={i} className="dd-announce-item" aria-hidden={i > 0}>{announce} <i>✦</i></span>
          ))}
        </div>
      </div>
      <header className={scrolled ? "dd-header is-scrolled" : "dd-header"}>
        <div className="dd-header-in">
          <button
            className="dd-icon dd-menu-btn"
            aria-label={menu ? (lang === "ar" ? "إغلاق القائمة" : "Close menu") : (lang === "ar" ? "فتح القائمة" : "Open menu")}
            aria-expanded={menu}
            aria-controls="dd-menu"
            onClick={() => setMenu((v) => !v)}
          >
            {menu ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link href={`/${lang}`} className="dd-logo">
            {brand.header
              ? <img src={brand.header.mark} alt={t(brand.name, lang)} width={40} height={26} className="dd-logo-mark" />
              : brand.logo
                ? <img src={brand.logo.mark} alt={t(brand.name, lang)} width={44} height={28} className="dd-logo-mark" />
                : <span className="dd-logo-letter">{brand.logoLetter}</span>}
            {brand.header
              ? <span className="dd-logo-name">{brand.header.word}</span>
              : !(brand.logo && brand.logoHasName) && <span className="dd-logo-name">{t(brand.name, lang)}</span>}
          </Link>
          <nav className="dd-nav" aria-label={lang === "ar" ? "التنقل الرئيسي" : "Main navigation"}>
            {nav.slice(0, 7).map((n) => (
              <Link key={n.key} href={n.href} className={path === n.href ? "active" : ""} aria-current={path === n.href ? "page" : undefined}>{n.label}</Link>
            ))}
          </nav>
          <div className="dd-actions">
            <button
              className="dd-icon"
              aria-label={lang === "ar" ? "بحث" : "Search"}
              aria-expanded={s}
              aria-controls="dd-search"
              onClick={() => setS((v) => !v)}
            >
              {s ? <X size={19} /> : <Search size={19} />}
            </button>
            <Link href={`/${lang}/account`} className="dd-icon" aria-label={accountLabel} title={accountLabel}><User size={19} /></Link>
            <button className="dd-icon dd-cart" aria-label={tr("cart", lang)} onClick={() => cart.setOpen(true)}>
              <ShoppingBag size={20} />
              {cart.count > 0 && <span className="dd-cart-badge">{cart.count}</span>}
            </button>
          </div>
        </div>
        {s && <div className="dd-search-panel" id="dd-search"><SearchBox lang={lang} autoFocus /></div>}
        {menu && (
          <nav className="dd-menu" id="dd-menu" aria-label={lang === "ar" ? "قائمة الموقع" : "Site menu"}>
            {/* تبديل اللغة: أيقونة في أول القائمة، بنفس مقاس وشكل أيقونات الهيدر */}
            <div className="dd-menu-top">
              {/* ١) بيل هادي: أيقونة كرة أرضية + اسم اللغة اللي هتروح لها */}
              <Link
                href={switchHref}
                className="dd-lang-v1"
                hidden={DD_LANG_VARIANT !== 1}
                onClick={() => setMenu(false)}
                aria-label={other === "en" ? "Switch to English" : "التبديل للعربية"}
              >
                <Globe size={17} />
                <span>{other === "en" ? "English" : "العربية"}</span>
              </Link>

              {/* ٢) مفتاح مقسوم AR | EN جوه تراك رمادي فاتح */}
              <div className="dd-lang-v2" role="group" aria-label={lang === "ar" ? "اللغة" : "Language"} hidden={DD_LANG_VARIANT !== 2}>
                <Link href={hrefAr} className={lang === "ar" ? "is-on" : ""} aria-current={lang === "ar" ? "true" : undefined} onClick={() => setMenu(false)}>AR</Link>
                <Link href={hrefEn} className={lang === "en" ? "is-on" : ""} aria-current={lang === "en" ? "true" : undefined} onClick={() => setMenu(false)}>EN</Link>
              </div>

              {/* ٣) صف أول في القائمة: شيب فيها كرة أرضية + كود اللغة الحالية، واسم اللغة التانية */}
              <Link
                href={switchHref}
                className="dd-lang-v3"
                hidden={DD_LANG_VARIANT !== 3}
                onClick={() => setMenu(false)}
                aria-label={other === "en" ? "Switch to English" : "التبديل للعربية"}
              >
                <span className="dd-lang-v3-chip"><Globe size={15} /><b>{lang === "ar" ? "AR" : "EN"}</b></span>
                <span className="dd-lang-v3-name">{other === "en" ? "English" : "العربية"}</span>
              </Link>
            </div>
            {nav.map((n) => (
              <Link key={n.key} href={n.href} className={path === n.href ? "active" : ""} onClick={() => setMenu(false)}>{n.label}</Link>
            ))}
            <button className="dd-menu-cart" onClick={() => { setMenu(false); cart.setOpen(true); }}>
              {tr("cart", lang)}{cart.count > 0 ? ` (${cart.count})` : ""}
            </button>
          </nav>
        )}
      </header>
    </>
  );
}
