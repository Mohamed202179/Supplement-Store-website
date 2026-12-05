"use client";
import { CartProvider } from "./CartProvider";
import CartDrawer from "./CartDrawer";
import Header from "./Header";
import Popup from "./Popup";
import MotionInit from "./MotionInit";
import type { Category, Lang } from "@/lib/types";
import type { StoreBrand } from "@/lib/brand";

export default function Shell({ lang, brand, cats, footer, children }: { lang: Lang; brand: StoreBrand; cats: Category[]; footer: React.ReactNode; children: React.ReactNode }) {
  return (
    <CartProvider>
      <Header lang={lang} brand={brand} cats={cats} />
      <main className="min-h-[60vh]">{children}</main>
      {footer}
      <CartDrawer lang={lang} />
      <Popup lang={lang} />
      <MotionInit />
    </CartProvider>
  );
}
