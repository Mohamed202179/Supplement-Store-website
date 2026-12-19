"use client";
// الشريط العايم الشفاف تحت على الموبايل — الأيقونات والمقاسات منقولة حرفيًا من القالب.
// بيظهر تحت 860px بس.
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartProvider";
import { waLink } from "@/lib/whatsapp";
import type { Lang } from "@/lib/types";

export default function DdDock({ lang, whatsapp }: { lang: Lang; whatsapp: string }) {
  const cart = useCart();
  const path = usePathname() || "";
  const ar = lang === "ar";
  const openMenu = () => window.dispatchEvent(new Event("dd:menu"));
  // عنصر الفلتر بيظهر بس في الصفحات اللي فيها لوحة الفلتر (نفس زر «الفلتر والترتيب»)
  const [hasFilter, setHasFilter] = useState(false);
  useEffect(() => {
    const on = () => setHasFilter(true);
    const off = () => setHasFilter(false);
    setHasFilter(document.documentElement.dataset.ddFilter === "1");
    window.addEventListener("dd:filter-available", on);
    window.addEventListener("dd:filter-unavailable", off);
    return () => { window.removeEventListener("dd:filter-available", on); window.removeEventListener("dd:filter-unavailable", off); };
  }, []);
  const inStore = [`/${lang}/collections`, `/${lang}/products`, `/${lang}/search`].some((p) => path === p || path.startsWith(p + "/"));
  const cartLabel = cart.count > 0
    ? (ar ? `فتح السلة، عدد المنتجات ${cart.count.toLocaleString("ar-EG")}` : `Open cart, ${cart.count} items`)
    : (ar ? "فتح السلة" : "Open cart");
  return (
    <nav className={`dd-dock${hasFilter ? " has-filter" : ""}`} dir="ltr" aria-label={ar ? "التنقل السفلي" : "Bottom navigation"}>
      <button type="button" className="dd-dock-item" aria-label={ar ? "فتح القائمة" : "Open menu"} title={ar ? "فتح القائمة" : "Open menu"} aria-expanded="false" aria-controls="site-menu" onClick={openMenu}>
        <span className="dd-dock-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 6.5h16M4 12h16M4 17.5h16" />
          </svg>
        </span>
      </button>
      <Link className={`dd-dock-item${inStore ? " active" : ""}`} href={`/${lang}/collections/all`} aria-label={ar ? "المتجر والأقسام" : "Shop and categories"} title={ar ? "المتجر والأقسام" : "Shop and categories"}>
        <span className="dd-dock-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6.7 4.6h10.6a1.8 1.8 0 0 1 1.7 1.3l1.1 4.1H3.9L5 5.9a1.8 1.8 0 0 1 1.7-1.3Z" />
            <path d="M6 10v8.1a1.9 1.9 0 0 0 1.9 1.9h8.2A1.9 1.9 0 0 0 18 18.1V10" />
            <path d="M10 20v-3.8a2 2 0 0 1 4 0V20" />
          </svg>
        </span>
      </Link>
      {hasFilter && (
        <button type="button" className="dd-dock-item" aria-label={ar ? "فتح الفلاتر" : "Open filters"} title={ar ? "فتح الفلاتر" : "Open filters"} onClick={() => window.dispatchEvent(new Event("dd:filter"))}>
          <span className="dd-dock-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4.5 5h15l-5.8 6.8v5.4l-3.4 1.9v-7.3L4.5 5Z" />
            </svg>
          </span>
        </button>
      )}
      <a className="dd-dock-item" href={waLink(whatsapp)} target="_blank" rel="noopener noreferrer" aria-label={ar ? "استشارة واتساب" : "WhatsApp consultation"} title={ar ? "استشارة واتساب" : "WhatsApp consultation"}>
        <span className="dd-dock-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20.3 11.8a8.3 8.3 0 0 1-12.2 7.3L3.7 20.3l1.2-4.3A8.3 8.3 0 1 1 20.3 11.8Z" />
            <path d="M9.1 8.1c.1-.3.3-.4.6-.4h.5c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.5a5.6 5.6 0 0 0 2.6 2.6l.5-.5c.2-.1.4-.2.6-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3-.2.5-.5.6-2.4.9-6.6-2.3-7.7-5-.3-.8-.2-1.6.4-2.3Z" fill="currentColor" stroke="none" />
          </svg>
        </span>
      </a>
      <button type="button" className="dd-dock-item" aria-label={cartLabel} title={cartLabel} onClick={() => cart.setOpen(true)}>
        <span className="dd-dock-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 4h2.1l2.3 11.1a1.9 1.9 0 0 0 1.9 1.5h8a1.9 1.9 0 0 0 1.9-1.5L20.7 7.5H6.2" />
            <circle cx="9.4" cy="20" r="1.35" fill="currentColor" stroke="none" />
            <circle cx="17.5" cy="20" r="1.35" fill="currentColor" stroke="none" />
          </svg>
          {cart.count > 0 && <span className="dd-dock-badge" aria-hidden="true">{cart.count.toLocaleString(ar ? "ar-EG" : "en-US")}</span>}
        </span>
      </button>
    </nav>
  );
}
