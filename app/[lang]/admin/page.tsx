"use client";
// Owner home: the way into every screen. Same sign-in as the orders screen.
import Link from "next/link";
import { useParams } from "next/navigation";
import { ShoppingBag, Settings, Home, FileText, Package, BadgePercent, Ticket, Boxes, Palette } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import type { Lang } from "@/lib/types";

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  const cards = [
    { href: `/${lang}/admin/orders`, icon: ShoppingBag, ar: "طلبات الموقع", en: "Website orders", dAr: "الطلبات اللي جاية من الموقع وحالتها.", dEn: "Orders coming from the site and their state." },
    { href: `/${lang}/admin/products`, icon: Package, ar: "المنتجات", en: "Products", dAr: "الاسم والصورة والسعر والقسم.", dEn: "Name, image, price and category." },
    { href: `/${lang}/admin/offers`, icon: BadgePercent, ar: "العروض", en: "Offers", dAr: "تخفيض على سعر منتج لفترة.", dEn: "A reduction on a product for a period." },
    { href: `/${lang}/admin/coupons`, icon: Ticket, ar: "الكوبونات", en: "Coupons", dAr: "أكواد خصم للعملاء.", dEn: "Discount codes for customers." },
    { href: `/${lang}/admin/bundles`, icon: Boxes, ar: "الباكدجات", en: "Bundles", dAr: "منتجات مع بعض بسعر واحد.", dEn: "Products together at one price." },
    { href: `/${lang}/admin/settings`, icon: Settings, ar: "إعدادات المتجر", en: "Store settings", dAr: "الشحن، إنستا باي، فودافون كاش، واتساب.", dEn: "Shipping, InstaPay, Vodafone Cash, WhatsApp." },
    { href: `/${lang}/admin/template`, icon: Palette, ar: "نصوص القالب", en: "Template text", dAr: "اسم المتجر، التليفون، العنوان، جمل الهيرو والفوتر.", dEn: "Store name, phone, address, hero and footer lines." },
    { href: `/${lang}/admin/home`, icon: Home, ar: "الصفحة الرئيسية", en: "Home page", dAr: "العنوان، الشريط، الأرقام، اللوجو، الألوان.", dEn: "Headline, announcement, figures, logo, colours." },
    { href: `/${lang}/admin/pages`, icon: FileText, ar: "صفحات الموقع", en: "Site pages", dAr: "من نحن، الاسترجاع، الشروط.", dEn: "About, returns, terms." },
  ];
  return (
    <AdminShell lang={lang} title={ar ? "إدارة الموقع" : "Site admin"}>
      {() => (
        <div className="grid max-w-3xl gap-3 sm:grid-cols-2">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <Link key={c.href} href={c.href} className="lift rounded-xl border p-5 hover:border-brand-600">
                <Icon className="text-brand-600" size={22} />
                <p className="mt-3 font-black">{ar ? c.ar : c.en}</p>
                <p className="mt-1 text-sm text-neutral-600">{ar ? c.dAr : c.dEn}</p>
              </Link>
            );
          })}
        </div>
      )}
    </AdminShell>
  );
}
