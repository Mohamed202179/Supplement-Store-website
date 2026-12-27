"use client";
import { CartProvider } from "./CartProvider";
import CartDrawer from "./CartDrawer";
import Header from "./Header";
import DdHeader from "./DdHeader";
import DdDock from "./DdDock";
import Popup from "./Popup";
import MotionInit from "./MotionInit";
import type { Lang } from "@/lib/types";
import type { StoreBrand } from "@/lib/brand";
import type { ResolvedLink } from "@/lib/links";

export default function Shell({ lang, brand, nav, footer, children }: { lang: Lang; brand: StoreBrand; nav: ResolvedLink[]; footer: React.ReactNode; children: React.ReactNode }) {
  return (
    <CartProvider>
      {/* براند ديلي دوز بيركب هيدر التصميم الجديد؛ باقي البراندات على الهيدر القديم زي ما هو */}
      {brand.slug === "daily_dose" ? <DdHeader lang={lang} brand={brand} nav={nav} /> : <Header lang={lang} brand={brand} nav={nav} />}
      <main id="main" tabIndex={-1} className="min-h-[60vh]">{children}</main>
      {footer}
      {brand.slug === "daily_dose" && <DdDock lang={lang} whatsapp={brand.whatsapp} />}
      <CartDrawer lang={lang} />
      {/* نافذة الاشتراك القديمة اتقفلت على ديلي دوز بس: عندها نافذة عرض الترحيب الجديدة،
          ومش منطقي الزائر يشوف نافذتين. باقي البراندات زي ما هي. */}
      {brand.slug !== "daily_dose" && <Popup lang={lang} />}
      <MotionInit />
    </CartProvider>
  );
}
