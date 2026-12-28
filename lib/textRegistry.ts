// فهرس نصوص الموقع: كل مفتاح في lib/i18n.ts معروض في شاشة واحدة مقسّم مجموعات،
// عشان المالك يعدّل أي جملة من غير ما يفتح الكود.
// استثناء موثق: مفاتيح الأهداف (muscle/fat/energy/health/recovery) مش مفاتيح Key
// في i18n أصلًا (سجل `goals` منفصل وما بيعدّيش على tr/النصوص المعدّلة)، فإضافتها
// هنا مش هتغيّر حاجة على الموقع؛ تحريرها محتاج ربطها بنظام النصوص الأول.
import type { Key } from "./i18n";

export type TextGroup = { titleAr: string; titleEn: string; keys: Key[] };

export const TEXT_GROUPS: TextGroup[] = [
  {
    titleAr: "الشريط العلوي والجمل الأربعة",
    titleEn: "Announcement bar and the four lines",
    keys: ["announce", "trust1", "trust2", "trust3", "trust4"],
  },
  {
    titleAr: "التنقل والفوتر",
    titleEn: "Navigation and footer",
    keys: ["home", "shop", "all", "about", "contact", "stores", "faq", "shipping", "returnsTitle", "termsTitle", "rights", "language", "region", "mapOpen"],
  },
  {
    titleAr: "أقسام الصفحة الرئيسية",
    titleEn: "Home page sections",
    keys: ["shopByCat", "shopByGoal", "bestSellers", "newArrivals", "bundlesTitle", "viewAll", "related", "brandL", "whatsappCta"],
  },
  {
    titleAr: "المنتجات والتصفح والبحث",
    titleEn: "Products, browsing and search",
    keys: ["products", "of", "sort", "filter", "availability", "price", "goal", "removeAll", "s_featured", "s_best", "s_pa", "s_pd", "s_az", "s_new", "results", "noResults", "suggestions", "collections", "searchFor", "search", "sale", "newB", "best", "inStock", "outOfStock", "lowStock", "addToCart", "chooseOpts", "fromPrice", "loadMore", "addedToCart"],
  },
  {
    titleAr: "صفحة المنتج",
    titleEn: "Product page",
    keys: ["description", "benefits", "ingredients", "usage", "warnings", "facts", "reviews", "qty", "flavor", "size", "factServings", "factServing", "factProtein", "factBrand", "factCategory", "uncategorized"],
  },
  {
    titleAr: "السلة والدفع",
    titleEn: "Cart and checkout",
    keys: ["cart", "subtotal", "shippingL", "total", "free", "shipAtCheckout", "checkout", "continue", "emptyCart", "remove", "freeShipLeft", "freeShipTail", "freeShipNote", "payPending"],
  },
  {
    titleAr: "نافذة العرض وصفحة التواصل",
    titleEn: "Popup and contact page",
    keys: ["popupTitle", "popupText", "contactSub", "contactFormName", "contactFormEmail", "contactFormMessage", "contactFormSend", "contactFormThanks"],
  },
];

export const ALL_TEXT_KEYS: Key[] = Array.from(new Set(TEXT_GROUPS.flatMap((g) => g.keys)));
