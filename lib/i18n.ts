import type { Lang } from "./types";

// كل نص ثابت في الواجهة بيبدأ من هنا، وأي مفتاح المالك يعدّله من شاشة «نصوص الموقع»
// بيوصل من قاعدة البيانات ويغلب القيمة اللي هنا. فاضي = القيمة اللي تحت.
const D = {
  // الرقم مش مكتوب هنا: {free} بيتحول لرقم free_shipping_from وقت العرض (lib/shipping.ts).
  announce: { ar: "شحن مجاني للطلبات من {free} ج.م بعد الخصومات • الدفع عند الاستلام قريبًا", en: "Free shipping from LE {free} after discounts • Cash on delivery coming soon" },
  home: { ar: "الرئيسية", en: "Home" }, shop: { ar: "تسوّق", en: "Shop" }, all: { ar: "كل المنتجات", en: "All products" },
  about: { ar: "من نحن", en: "About us" }, contact: { ar: "تواصل معنا", en: "Contact" }, stores: { ar: "فروعنا", en: "Our stores" },
  faq: { ar: "الأسئلة الشائعة", en: "FAQ" }, shipping: { ar: "الشحن والتوصيل", en: "Shipping & delivery" },
  search: { ar: "ابحث عن منتج...", en: "Search products..." }, cart: { ar: "السلة", en: "Cart" },
  addToCart: { ar: "أضف للسلة", en: "Add to cart" }, chooseOpts: { ar: "اختر النوع", en: "Choose options" },
  outOfStock: { ar: "نفد المخزون", en: "Out of stock" }, inStock: { ar: "متوفر", en: "In stock" },
  lowStock: { ar: "كمية محدودة", en: "Limited quantity" },
  sale: { ar: "خصم", en: "Sale" }, newB: { ar: "جديد", en: "New" }, best: { ar: "الأكثر مبيعًا", en: "Best seller" },
  sort: { ar: "ترتيب حسب", en: "Sort by" }, filter: { ar: "فلتر", en: "Filter" },
  availability: { ar: "التوفر", en: "Availability" }, price: { ar: "السعر", en: "Price" }, brandL: { ar: "الماركة", en: "Brand" },
  goal: { ar: "الهدف", en: "Goal" }, removeAll: { ar: "إزالة الكل", en: "Remove all" },
  products: { ar: "منتج", en: "products" }, of: { ar: "من", en: "of" },
  s_featured: { ar: "المميزة", en: "Featured" }, s_best: { ar: "الأكثر مبيعًا", en: "Best selling" },
  s_pa: { ar: "السعر: من الأقل للأعلى", en: "Price, low to high" }, s_pd: { ar: "السعر: من الأعلى للأقل", en: "Price, high to low" },
  s_az: { ar: "أبجديًا (أ - ي)", en: "Alphabetically, A-Z" }, s_new: { ar: "الأحدث", en: "Newest" },
  results: { ar: "نتيجة بحث عن", en: "results found for" }, noResults: { ar: "مفيش نتائج مطابقة", en: "No matching products" },
  suggestions: { ar: "اقتراحات", en: "Suggestions" }, collections: { ar: "الأقسام", en: "Collections" },
  searchFor: { ar: "ابحث عن", en: "Search for" },
  shopByCat: { ar: "تسوّق حسب القسم", en: "Shop by category" }, shopByGoal: { ar: "تسوّق حسب الهدف", en: "Shop by goal" },
  bestSellers: { ar: "الأكثر مبيعًا", en: "Best sellers" }, newArrivals: { ar: "وصل حديثًا", en: "New arrivals" },
  viewAll: { ar: "عرض الكل", en: "View all" }, related: { ar: "منتجات مشابهة", en: "You may also like" },
  qty: { ar: "الكمية", en: "Quantity" }, flavor: { ar: "النكهة", en: "Flavor" }, size: { ar: "الحجم", en: "Size" },
  description: { ar: "الوصف", en: "Description" }, benefits: { ar: "الفوائد", en: "Benefits" }, facts: { ar: "معلومات المنتج", en: "Product facts" },
  ingredients: { ar: "المكونات", en: "Ingredients" }, usage: { ar: "طريقة الاستخدام", en: "How to use" }, warnings: { ar: "تحذيرات", en: "Warnings" },
  reviews: { ar: "تقييم", en: "reviews" },
  subtotal: { ar: "المجموع الفرعي", en: "Subtotal" }, shippingL: { ar: "الشحن", en: "Shipping" }, total: { ar: "الإجمالي", en: "Total" },
  free: { ar: "مجاني", en: "Free" }, shipAtCheckout: { ar: "يُحسب عند الدفع", en: "Calculated at checkout" }, checkout: { ar: "إتمام الطلب", en: "Checkout" }, continue: { ar: "كمّل التسوق", en: "Continue shopping" },
  emptyCart: { ar: "السلة فاضية", en: "Your cart is empty" }, remove: { ar: "حذف", en: "Remove" },
  freeShipLeft: { ar: "فاضل", en: "Add" }, freeShipTail: { ar: "ويبقى الشحن مجاني", en: "more for free shipping" },
  popupTitle: { ar: "خصم ١٠٪ على أول طلب", en: "10% off your first order" }, popupText: { ar: "اشترك واحصل على كود الخصم (تجريبي).", en: "Subscribe to get your code (demo)." },
  rights: { ar: "جميع الحقوق محفوظة", en: "All rights reserved" }, language: { ar: "اللغة", en: "Language" }, region: { ar: "اختر المنطقة", en: "Choose your region" },
  trust1: { ar: "منتجات أصلية ١٠٠٪", en: "100% authentic" }, trust2: { ar: "توصيل لكل المحافظات", en: "Nationwide delivery" },
  trust3: { ar: "استرجاع خلال ١٤ يوم", en: "14-day returns" }, trust4: { ar: "دعم واتساب", en: "WhatsApp support" },
  payPending: { ar: "طرق الدفع", en: "Payment methods" },
  // نصوص كانت مكتوبة جوه الكومبوننتس، بقت مفاتيح من الشاشة.
  returnsTitle: { ar: "الاسترجاع والاستبدال", en: "Returns & exchange" },
  termsTitle: { ar: "الشروط والأحكام", en: "Terms & conditions" },
  bundlesTitle: { ar: "باكدجات بسعر أقل", en: "Bundles for less" },
  whatsappCta: { ar: "واتساب", en: "WhatsApp" },
  mapOpen: { ar: "افتح الخريطة", en: "Open map" },
  contactSub: { ar: "بنرد خلال ساعات العمل.", en: "We reply during opening hours." },
  contactFormName: { ar: "الاسم", en: "Name" },
  contactFormEmail: { ar: "الإيميل أو الموبايل", en: "Email / Phone" },
  contactFormMessage: { ar: "رسالتك", en: "Your message" },
  contactFormSend: { ar: "إرسال عبر واتساب", en: "Send via WhatsApp" },
  contactFormThanks: { ar: "فتحنا واتساب برسالتك — دوس إرسال هناك عشان توصلنا.", en: "We opened WhatsApp with your message — press send there to reach us." },
  factServings: { ar: "عدد الجرعات", en: "Servings" },
  factServing: { ar: "حجم الجرعة", en: "Serving size" },
  factProtein: { ar: "بروتين / جرعة", en: "Protein / serving" },
  factBrand: { ar: "الماركة", en: "Brand" },
  factCategory: { ar: "القسم", en: "Category" },
  uncategorized: { ar: "بدون قسم", en: "Uncategorized" },
  fromPrice: { ar: "من", en: "From" },
  freeShipNote: { ar: "ويبقى الشحن مجاني", en: "more for free shipping" },
  loadMore: { ar: "حمّل المزيد", en: "Load more" },
  addedToCart: { ar: "تمت الإضافة", en: "Added" },
};
export type Key = keyof typeof D;
export const DEFAULTS = D as Record<Key, { ar: string; en: string }>;

// القيم اللي المالك كتبها في شاشة النصوص: مفتاح القاموس ← النص العربي/الإنجليزي.
export type TextOverrides = Record<string, { ar?: string; en?: string }>;

// توحيد عرضي لنصوص الواجهة العربية (الافتراضية والمعدّلة من الأدمن):
// أرقام عربية-هندية و٪ زي باقي الموقع، وتصحيح «اسعار مميزه» الشائعة.
// عرض فقط — المحفوظ في الأدمن ما بيتلمسش، ورقم تليفون طويل أو إيميل
// أو placeholder زي {free} بيعدي زي ما هو.
const arUiText = (s: string) =>
  s.replace(/اسعار مميزه/g, "أسعار مميزة")
    .split(/(\s+)/)
    .map((tok, i, toks) =>
      // كود دولة قبل رقم طويل («+20 1090663336») بيعدي مع الرقم زي ما هو
      // بدل ما يطلع مخلوط «+٢٠ 1090663336».
      tok.includes("@") || tok.includes("{") || /\d{7,}/.test(tok) ||
      (/^\+?[0-9]+$/.test(tok) && /\d{7,}/.test(toks[i + 2] ?? ""))
        ? tok
        : tok.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]).replace(/([٠-٩])%/g, "$1٪"),
    )
    .join("");

export const tr = (k: Key, lang: Lang, texts?: TextOverrides) => {
  const o = texts?.[k]?.[lang];
  const v = (o && o.trim()) || D[k][lang];
  return lang === "ar" ? arUiText(v) : v;
};
// نسخة مربوطة بنصوص المتجر، عشان صفحات السيرفر تستخدمها من غير ما تلفّ النصوص في كل نداء.
export const makeTr = (texts?: TextOverrides) => (k: Key, lang: Lang) => tr(k, lang, texts);

export const goals: Record<string, { ar: string; en: string }> = {
  muscle: { ar: "بناء العضلات", en: "Build muscle" }, fat: { ar: "حرق الدهون", en: "Fat loss" },
  energy: { ar: "الطاقة والأداء", en: "Energy & performance" }, health: { ar: "الصحة العامة", en: "General health" },
  recovery: { ar: "التعافي", en: "Recovery" },
};
export const isLang = (v: string): v is Lang => v === "ar" || v === "en";
