"use client";
// الشريط العايم الشفاف تحت على الموبايل (من القالب): قائمة، المتجر، واتساب، السلة.
// بيظهر تحت 860px بس، ونفس المقاسات والشفافية اللي في القالب.
import Link from "next/link";
import { Menu, Store, ShoppingBag } from "lucide-react";
import { useCart } from "./CartProvider";
import { waLink } from "@/lib/whatsapp";
import type { Lang } from "@/lib/types";

export default function DdDock({ lang, whatsapp }: { lang: Lang; whatsapp: string }) {
  const cart = useCart();
  const ar = lang === "ar";
  const openMenu = () => window.dispatchEvent(new Event("dd:menu"));
  return (
    <nav className="dd-dock" aria-label={ar ? "روابط سريعة" : "Quick links"}>
      <button type="button" className="dd-dock-item" aria-label={ar ? "فتح القائمة" : "Open menu"} onClick={openMenu}>
        <span className="dd-dock-icon"><Menu size={28} strokeWidth={2} aria-hidden="true" /></span>
      </button>
      <Link className="dd-dock-item" href={`/${lang}/collections/all`} aria-label={ar ? "المتجر والأقسام" : "Shop and categories"}>
        <span className="dd-dock-icon"><Store size={28} strokeWidth={2} aria-hidden="true" /></span>
      </Link>
      <a className="dd-dock-item" href={waLink(whatsapp)} aria-label={ar ? "استشارة واتساب" : "WhatsApp"} target="_blank" rel="noopener noreferrer">
        <span className="dd-dock-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20.3 11.8a8.3 8.3 0 0 1-12.2 7.3L3.7 20.3l1.2-4.4a8.3 8.3 0 1 1 15.4-4.1Z" />
            <path d="M8.9 9.2c.2-.5.5-.6.9-.6h.6c.2 0 .4.1.5.4l.6 1.4c.1.2 0 .4-.1.6l-.5.6c-.1.2-.2.4 0 .6.5.9 1.3 1.6 2.2 2.1.2.1.4 0 .6-.1l.6-.6c.2-.2.4-.2.6-.1l1.4.7c.2.1.4.3.4.5v.6c0 .4-.2.8-.7 1-.5.2-1.2.3-2 0-1.3-.4-2.5-1.2-3.5-2.2-1-1-1.8-2.2-2.2-3.5-.2-.7-.2-1.4 0-1.9Z" />
          </svg>
        </span>
      </a>
      <button type="button" className="dd-dock-item" aria-label={ar ? "فتح السلة" : "Open cart"} onClick={() => cart.setOpen(true)}>
        <span className="dd-dock-icon">
          <ShoppingBag size={28} strokeWidth={2} aria-hidden="true" />
          {cart.count > 0 && <span className="dd-dock-badge">{cart.count.toLocaleString(ar ? "ar-EG" : "en-US")}</span>}
        </span>
      </button>
    </nav>
  );
}
