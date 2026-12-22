// قايمة واحدة لكل حاجة قابلة للتعديل: نفس القايمة بترسم تابات الشاشات وكروت الصفحة الرئيسية،
// فالمالك بيلاقي كل حاجة في مكان واحد مش بيدوّر على شاشة.
import {
  BadgePercent, Boxes, FileText, Home, LayoutList, MapPin, Package, Palette, Settings, Star, Tags,
  ShoppingBag, Ticket, Type, Link2, ListOrdered,
} from "lucide-react";

export type AdminGroupId = "sell" | "home" | "store" | "settings";

export type AdminArea = {
  href: string;          // المسار بعد /{lang}/admin
  ar: string;
  en: string;
  dAr: string;
  dEn: string;
  icon: typeof Home;
  // المجموعة اللي الشاشة بتظهر تحتها في قايمة الأدمن. القايمة ١٦ شاشة، فمن غير
  // تقسيم المالك بيدوّر. الترتيب جوه كل مجموعة هو ترتيب ADMIN_AREAS.
  group: AdminGroupId;
};

// أربع مجموعات بس، بأسماء عربية قصيرة من غير مصطلحات: البيع، الرئيسية، المتجر، الإعدادات.
export const ADMIN_GROUPS: { id: AdminGroupId; ar: string; en: string }[] = [
  { id: "sell", ar: "البيع", en: "Selling" },
  { id: "home", ar: "الصفحة الرئيسية", en: "Home page" },
  { id: "store", ar: "المتجر", en: "Store" },
  { id: "settings", ar: "الإعدادات", en: "Settings" },
];

export const ADMIN_AREAS: AdminArea[] = [
  { href: "orders", group: "sell", icon: ShoppingBag, ar: "طلبات الموقع", en: "Website orders", dAr: "الطلبات اللي جاية من الموقع وحالتها.", dEn: "Orders coming from the site and their state." },
  { href: "products", group: "sell", icon: Package, ar: "المنتجات", en: "Products", dAr: "الاسم والصورة والسعر والقسم.", dEn: "Name, image, price and category." },
  { href: "offers", group: "sell", icon: BadgePercent, ar: "العروض", en: "Offers", dAr: "تخفيض على سعر منتج لفترة.", dEn: "A reduction on a product for a period." },
  { href: "coupons", group: "sell", icon: Ticket, ar: "الكوبونات", en: "Coupons", dAr: "أكواد خصم للعملاء.", dEn: "Discount codes for customers." },
  { href: "bundles", group: "sell", icon: Boxes, ar: "الباكدجات", en: "Bundles", dAr: "منتجات مع بعض بسعر واحد.", dEn: "Products together at one price." },
  { href: "home", group: "home", icon: Home, ar: "محتوى الرئيسية", en: "Home content", dAr: "العنوان، الشريط، الأرقام، اللوجو، الألوان.", dEn: "Headline, announcement, figures, logo, colours." },
  { href: "sections", group: "home", icon: ListOrdered, ar: "ترتيب أقسام الرئيسية", en: "Home sections", dAr: "طلع ونزّل الأقسام أو خبّي اللي مش عايزه.", dEn: "Reorder the home sections or hide one." },
  { href: "brands", group: "home", icon: Tags, ar: "شريط اللوجوهات", en: "Logo strip", dAr: "صور الشريط المتحرك: تضيف صورة، تغيّر صورة، أو تحذف صورة.", dEn: "Images in the moving strip: add, replace or delete one." },
  { href: "reviews", group: "home", icon: Star, ar: "آراء العملاء", en: "Customer reviews", dAr: "الآراء اللي تظهر في قسم «آراء حقيقية».", dEn: "The reviews shown in the «real reviews» section." },
  { href: "template", group: "store", icon: Palette, ar: "بيانات المتجر", en: "Store details", dAr: "اسم المتجر، التليفون، العنوان، جمل الفوتر.", dEn: "Store name, phone, address, footer lines." },
  { href: "texts", group: "store", icon: Type, ar: "نصوص الموقع", en: "Site texts", dAr: "كل جملة وزر وعنوان في الموقع.", dEn: "Every label, button and heading." },
  { href: "pages", group: "store", icon: FileText, ar: "صفحات الموقع", en: "Site pages", dAr: "من نحن، الشحن، الأسئلة، التواصل، الاسترجاع، الشروط.", dEn: "About, shipping, FAQ, contact, returns, terms." },
  { href: "menu", group: "store", icon: Link2, ar: "القوائم واللينكات", en: "Menu & links", dAr: "لينكات الهيدر والفوتر: زوّد، عدّل، رتّب، احذف.", dEn: "Header and footer links: add, edit, reorder, delete." },
  { href: "branches", group: "store", icon: MapPin, ar: "الفروع", en: "Branches", dAr: "اسم الفرع، العنوان، التليفون، المواعيد، الخريطة.", dEn: "Branch name, address, phone, hours, map." },
  { href: "design", group: "store", icon: LayoutList, ar: "الخط", en: "Font", dAr: "خط الموقع كله من ليستة خطوط عربية جاهزة.", dEn: "The site font from a short Arabic list." },
  { href: "settings", group: "settings", icon: Settings, ar: "إعدادات المتجر", en: "Store settings", dAr: "الشحن، إنستا باي، فودافون كاش، واتساب.", dEn: "Shipping, InstaPay, Vodafone Cash, WhatsApp." },
];
