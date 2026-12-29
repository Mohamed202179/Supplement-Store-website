"use client";
import { useEffect, useRef, useState } from "react";
import IntentLink from "./IntentLink";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X, ShoppingBag, Search, User, Globe } from "lucide-react";
import SearchBox from "./SearchBox";
import { useCart } from "./CartProvider";
import { useTr } from "./TextProvider";
import { num, t } from "@/lib/format";
import type { Lang } from "@/lib/types";
import type { StoreBrand } from "@/lib/brand";
import type { ResolvedLink } from "@/lib/links";
import { langPath, switchLang } from "@/lib/langPath";
import { trapTab } from "./useFocusTrap";

// هيدر ديلي دوز: تصميم القالب الجديد (شريط عائم + بحث بأيقونة + قائمة منسدلة)،
// وبنفس لينكات الموقع وتبديل اللغة والحساب والسلة بتاعة الموقع ده.
// بيتركّب لبراند daily_dose بس؛ باقي البراندات بتفضل على Header.tsx القديم.
export default function DdHeader({ lang, brand, nav }: { lang: Lang; brand: StoreBrand; nav: ResolvedLink[] }) {
  const tr = useTr();
  const cart = useCart();
  const path = usePathname() || `/${lang}`;
  // المسار الحالي بشرطة أخيرة والروابط من غيرها: المقارنة بعد توحيد الشرطة
  // وإلا حالة «active» وaria-current ما بيتحققوش أبدًا.
  const samePath = (href: string) => path.replace(/\/+$/, "") === href.replace(/\/+$/, "");
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [s, setS] = useState(false);
  // تركيز الكيبورد: القائمة/البحث بيفتحوا ويقفلوا من غير ما التركيز يضيع
  // على body — الفتح بينقله لأول عنصر، والقفل بـEscape/الزرار بيرجّعه
  // للعنصر اللي فتح (زرار الهيدر أو زرار الدوك). التنقل لصفحة تانية
  // بيقفل من غير إرجاع عشان ما يزاحمش تركيز الصفحة الجديدة.
  const headerRef = useRef<HTMLElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const searchBtnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const menuOpener = useRef<HTMLElement | null>(null);
  const closeMenu = (refocus: boolean) => {
    setMenu(false);
    // التركيز بعد إزالة inert عن الخلفية (تنضيف التأثير): تركيز عنصر
    // جوّه شجرة inert بيترفض وبيقع على body، فبنستنى إطارين.
    if (refocus) {
      const target = menuOpener.current ?? menuBtnRef.current;
      requestAnimationFrame(() => requestAnimationFrame(() => target?.focus({ preventScroll: true })));
    }
  };
  const toggleMenu = (opener?: HTMLElement | null) => {
    if (menu) closeMenu(true);
    else { menuOpener.current = opener ?? menuBtnRef.current; setMenu(true); }
  };
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let raf = 0;
    const f = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setScrolled(window.scrollY > 8)); };
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", f); };
  }, []);
  // أي تنقل بين الصفحات بيقفل القائمة والبحث
  useEffect(() => { setMenu(false); setS(false); }, [path]);
  // الشريط العايم تحت على الموبايل بيفتح نفس قايمة الهيدر
  useEffect(() => {
    const f = () => toggleMenu(document.activeElement as HTMLElement | null);
    window.addEventListener("dd:menu", f);
    return () => window.removeEventListener("dd:menu", f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu]);
  // فتح القائمة: التركيز لأول رابط تنقل، مش رابط اللغة، من غير سكرول مفاجئ.
  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector<HTMLElement>(":scope > a[href]")?.focus({ preventScroll: true });
  }, [menu]);
  useEffect(() => {
    if (!menu && !s) return;
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (menu) closeMenu(true);
        // أول Escape بيقفل اقتراحات البحث بس (SearchBox)، والتاني اللوحة.
        const ae = document.activeElement as HTMLElement | null;
        if (s && ae?.getAttribute("aria-expanded") !== "true") { setS(false); searchBtnRef.current?.focus({ preventScroll: true }); }
      }
      // القائمة مودال فعلي: Tab محبوس جوه القائمة نفسها (فيها زرار قفل)،
      // مش الهيدر كله — اللوجو والبحث والحساب برّه الحوار.
      if (menu) trapTab(menuRef)(e);
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [menu, s]);
  useEffect(() => {
    if (!menu) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // الخلفية inert أثناء فتح القائمة: الصفحة والدوك وشريط الإعلان برّه
    // شجرة الإتاحة ومش قابلين للضغط، زي درج السلة والفلاتر بالظبط.
    const bg = Array.from(document.querySelectorAll<HTMLElement>(
      "main, footer, .dd-dock, .wa-pulse, .dd-announce, .dd-header-in",
    ));
    for (const el of bg) el.inert = true;
    // تدوير/تكبير لعرض الديسكتوب والقائمة مفتوحة: بتقفل ويرجع التركيز
    // لأول رابط تنقل ظاهر، بدل قائمة عالقة وسكرول مقفول وتركيز على body.
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMq = () => {
      if (!mq.matches) return;
      setMenu(false);
      requestAnimationFrame(() => requestAnimationFrame(() =>
        headerRef.current?.querySelector<HTMLElement>(".dd-nav a[href]")?.focus({ preventScroll: true })));
    };
    mq.addEventListener("change", onMq);
    return () => {
      document.body.style.overflow = prev;
      for (const el of bg) el.inert = false;
      mq.removeEventListener("change", onMq);
    };
  }, [menu]);

  const other: Lang = lang === "ar" ? "en" : "ar";
  // نفس الصفحة باللغة التانية، ومعاها البحث/الترتيب. مش موجودة = الرئيسية.
  const switchHref = langPath(path, other);
  const announce = t(brand.announce ?? tr("announce", lang), lang);
  const accountLabel = lang === "ar" ? "حسابي" : "My account";

  return (
    <>
      <div className="dd-announce">
        <span className="sr-only">{announce}</span>
        <div className="dd-announce-track" aria-hidden="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <span key={i} className="dd-announce-item">{announce} <i /></span>
          ))}
        </div>
      </div>
      <header ref={headerRef} className={`dd-header${scrolled ? " is-scrolled" : ""}${menu ? " is-menu-open" : ""}`}>
        <div className="dd-header-in">
          <button
            ref={menuBtnRef}
            className="dd-icon dd-menu-btn"
            aria-label={menu ? (lang === "ar" ? "إغلاق القائمة" : "Close menu") : (lang === "ar" ? "فتح القائمة" : "Open menu")}
            aria-expanded={menu}
            aria-controls="dd-menu"
            onClick={() => toggleMenu(menuBtnRef.current)}
          >
            {menu ? <X size={20} /> : <Menu size={20} />}
          </button>
          <IntentLink prefetch={false} href={`/${lang}`} className="dd-logo" ariaLabel={t(brand.name, lang)}>
            {brand.header
              ? <img src={brand.header.mark} alt="" width={40} height={26} decoding="async" className="dd-logo-mark" />
              : brand.logo
                ? <img src={brand.logo.mark} alt={brand.logoHasName ? t(brand.name, lang) : ""} width={44} height={28} decoding="async" className="dd-logo-mark" />
                : <span className="dd-logo-letter">{brand.logoLetter}</span>}
            {brand.header
              ? <span className="dd-logo-name">{brand.header.word}</span>
              : !(brand.logo && brand.logoHasName) && <span className="dd-logo-name">{t(brand.name, lang)}</span>}
          </IntentLink>
          <nav className="dd-nav" aria-label={lang === "ar" ? "التنقل الرئيسي" : "Main navigation"}>
            {nav.slice(0, 7).map((n) => (
              <IntentLink prefetch={false} key={n.key} href={n.href} className={samePath(n.href) ? "active" : ""} ariaCurrent={samePath(n.href) ? "page" : undefined}>{n.label}</IntentLink>
            ))}
          </nav>
          <div className="dd-actions">
            {/* تبديل اللغة على الديسكتوب: القائمة مخفية هناك، فاللغة كانت في الفوتر بس */}
            <IntentLink prefetch={false} href={switchHref} className="dd-lang dd-lang-desktop" onClick={(e) => { e.preventDefault(); void switchLang((h) => router.push(h), path, other, window.location.search.replace(/^\?/, "")); }} ariaLabel={other === "en" ? "Switch to English" : "التبديل للعربية"}><Globe size={15} /><span>{other === "en" ? "English" : "العربية"}</span></IntentLink>
            <button
              ref={searchBtnRef}
              className="dd-icon"
              aria-label={lang === "ar" ? "بحث" : "Search"}
              aria-expanded={s}
              aria-controls="dd-search"
              onClick={() => { if (s) { setS(false); searchBtnRef.current?.focus({ preventScroll: true }); } else setS(true); }}
            >
              {s ? <X size={19} /> : <Search size={19} />}
            </button>
            <IntentLink prefetch={false} href={`/${lang}/account`} className="dd-icon" ariaLabel={accountLabel} title={accountLabel}><User size={19} /></IntentLink>
            <button className="dd-icon dd-cart" data-cart-icon aria-label={cart.count > 0 ? (lang === "ar" ? `فتح السلة، عدد المنتجات ${num(cart.count, lang)}` : `Open cart, ${cart.count} items`) : tr("cart", lang)} onClick={() => { const p = window.location.pathname; if (/^\/(ar|en)\/checkout\/?$/.test(p)) window.location.assign(`/${lang}/cart`); else if (/^\/(ar|en)\/cart\/?$/.test(p)) window.scrollTo({ top: 0, behavior: "smooth" }); else cart.setOpen(true); }}>
              <ShoppingBag size={20} />
              {cart.count > 0 && <span className="dd-cart-badge" aria-hidden="true">{num(cart.count, lang)}</span>}
            </button>
          </div>
        </div>
        {s && <div className="dd-search-panel" id="dd-search"><SearchBox lang={lang} autoFocus /></div>}
        {menu && (
          <>
          <button type="button" aria-hidden="true" tabIndex={-1} className="dd-menu-backdrop" onClick={() => { setMenu(false); menuBtnRef.current?.focus({ preventScroll: true }); }} />
          <nav ref={menuRef} className="dd-menu" id="dd-menu" role="dialog" aria-modal="true" aria-label={lang === "ar" ? "قائمة الموقع" : "Site menu"}>
            {/* تبديل اللغة: أيقونة في أول القائمة، بنفس مقاس وشكل أيقونات الهيدر */}
            <div className="dd-menu-top">
              <button type="button" className="dd-menu-close" aria-label={lang === "ar" ? "إغلاق القائمة" : "Close menu"} onClick={() => closeMenu(true)}><X size={19} /></button>
              {/* تبديل اللغة: بيل هادي — كرة أرضية + اسم اللغة اللي هتروح لها */}
              <IntentLink prefetch={false}
                href={switchHref}
                className="dd-lang-v1"
                onClick={(e) => { e.preventDefault(); setMenu(false); void switchLang((h) => router.push(h), path, other, window.location.search.replace(/^\?/, "")); }}
                ariaLabel={other === "en" ? "Switch to English" : "التبديل للعربية"}
              >
                <Globe size={17} />
                <span>{other === "en" ? "English" : "العربية"}</span>
              </IntentLink>
            </div>
            {nav.map((n) => (
              <IntentLink prefetch={false} key={n.key} href={n.href} className={samePath(n.href) ? "active" : ""} ariaCurrent={samePath(n.href) ? "page" : undefined} onClick={() => setMenu(false)}>{n.label}</IntentLink>
            ))}
            <button className="dd-menu-cart" onClick={() => { setMenu(false); cart.setOpen(true); }}>
              {tr("cart", lang)}{cart.count > 0 ? ` (${num(cart.count, lang)})` : ""}
            </button>
          </nav>
          </>
        )}
      </header>
    </>
  );
}
