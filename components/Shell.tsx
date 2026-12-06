"use client";
import { CartProvider } from "./CartProvider";
import CartDrawer from "./CartDrawer";
import Header from "./Header";
import Popup from "./Popup";
import MotionInit from "./MotionInit";
import type { Lang } from "@/lib/types";
import type { StoreBrand } from "@/lib/brand";
import type { ResolvedLink } from "@/lib/links";

export default function Shell({ lang, brand, nav, footer, children }: { lang: Lang; brand: StoreBrand; nav: ResolvedLink[]; footer: React.ReactNode; children: React.ReactNode }) {
  return (
    <CartProvider>
      <Header lang={lang} brand={brand} nav={nav} />
      <main className="min-h-[60vh]">{children}</main>
      {footer}
      <CartDrawer lang={lang} />
      <Popup lang={lang} />
      <MotionInit />
    </CartProvider>
  );
}
