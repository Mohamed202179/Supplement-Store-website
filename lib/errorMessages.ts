// ترجمة رسائل خطأ الكوبون وإرسال الطلب بلغة الصفحة — طبقة عرض بس.
// قاعدة البيانات ومسار الطلب بيرجعوا رسائل عربية ثابتة (sql/07 وsql/24
// وapp/api/orders/route.ts). العميل الإنجليزي كان بيشوفها عربي زي ما هي.
// هنا خريطة للرسائل المعروفة بالحرف، مع حفظ الرقم/اسم المنتج اللي جوه
// الرسالة، وأي رسالة مش معروفة بتتحول لرسالة عامة بلغة الصفحة بدل ما
// النص الخام من القاعدة يتعرض. العربي المعروف بيفضل زي ما هو بالحرف،
// ومفيش أي تغيير في حساب خصم/سعر/مخزون — الرسالة المعروضة بس.
import type { Lang } from "./types";

export type StoreErrorKind = "coupon" | "order";

const GENERIC: Record<StoreErrorKind, Record<Lang, string>> = {
  coupon: { ar: "الكوبون غير صحيح", en: "This coupon code is not valid" },
  order: { ar: "مش قادرين نسجّل الطلب، جرّب تاني", en: "We could not place your order — please try again" },
};

// الرسائل الثابتة المعروفة: عربي القاعدة/المسار -> إنجليزي الصفحة.
const KNOWN_EN: Record<string, string> = {
  // كوبون (web_coupon_check + web_place_order)
  "الكوبون غير صحيح": "This coupon code is not valid",
  "الكوبون متوقف": "This coupon is currently paused",
  "الكوبون لسه مفتحش": "This coupon is not active yet",
  "الكوبون انتهى": "This coupon has expired",
  "الكوبون خلص": "This coupon has reached its usage limit",
  "محاولات كتير على الكوبون، استنى شوية وجرّب تاني": "Too many coupon attempts — wait a bit and try again",
  // إعدادات/اتصال
  "إعدادات المتجر غير مكتملة": "The store is not fully set up yet — please try again later",
  "إعدادات المتجر غير مكتملة على السيرفر": "The store is not fully set up yet — please try again later",
  "مش قادرين نوصل للسيرفر، جرّب تاني": "Cannot reach the server, try again",
  "مش قادرين نتحقق من الكوبون دلوقتي، جرّب تاني": "We could not verify the coupon right now — please try again",
  "مش قادرين نسجّل الطلب، جرّب تاني": "We could not place your order — please try again",
  "رد غير متوقع من السيرفر": "Unexpected response from the server — please try again",
  "طلب غير صالح": "Invalid request — please try again",
  "مفتاح الطلب غير صحيح": "Invalid order request — please try again",
  // سلة وكمية
  "السلة فاضية": "Your cart is empty",
  "عدد الأصناف كبير": "Too many items in this order",
  "كمية غير صحيحة": "Invalid quantity",
  "كمية الباكدج غير صحيحة": "Invalid bundle quantity",
  "باكدج غير صحيح": "Invalid bundle",
  "الباكدج غير متاح": "This bundle is not available right now",
  "الباكدج فاضي": "This bundle is not available right now",
  "منتج غير صحيح": "Invalid product",
  "منتج غير موجود": "This product is no longer available",
  // بيانات العميل والدفع
  "اكتب الاسم بالكامل": "Please enter your full name",
  "رقم الموبايل غير صحيح": "Please enter a valid mobile number",
  "اختار المحافظة": "Please choose your governorate",
  "اكتب العنوان بالتفصيل": "Please enter your full address",
  "اختار طريقة الدفع": "Choose a payment method",
  "طريقة دفع غير صحيحة": "Choose a payment method",
  "سجّل دخولك عشان تكمل الطلب": "Please sign in to complete your order",
  "جلستك انتهت، سجّل دخولك تاني عشان تكمل الطلب": "Your session expired — please sign in again to complete your order",
  "طريقة الدفع دي مش متاحة دلوقتي": "This payment method is not available right now",
  "محاولات كتير، استنى شوية وجرّب تاني": "Too many attempts — wait a bit and try again",
};

// أنماط فيها رقم/اسم لازم يتحفظ زي ما هو جوه الترجمة.
const PATTERNS: { re: RegExp; en: (m: RegExpMatchArray) => string }[] = [
  // الكوبون للطلبات من 3000 ج.م
  {
    re: /^الكوبون للطلبات من\s+(.+?)\s*ج\.م$/,
    en: (m) => `This coupon applies to orders from LE ${m[1]}`,
  },
  // المنتج "X" غير متاح حاليًا
  {
    re: /^المنتج\s+"(.+)"\s+غير متاح حاليًا$/,
    en: (m) => `"${m[1]}" is not available right now`,
  },
  // الكمية المطلوبة من "X" غير متوفرة (المتاح N)
  {
    re: /^الكمية المطلوبة من\s+"(.+)"\s+غير متوفرة\s*\(المتاح\s+(.+?)\)$/,
    en: (m) =>
      Number(m[2]) > 0
        ? `The requested quantity of "${m[1]}" is not available (only ${m[2]} left)`
        : `"${m[1]}" is out of stock`,
  },
];

// رسائل من عندنا أصلًا بلغة الصفحة (مهلة فحص الكوبون): معروفة وبتعدي زي ما هي.
const KNOWN_OWN = new Set([
  "التحقق من الكوبون أخد وقت طويل، جرّب تاني",
  "Coupon check timed out, try again",
  "حصلت مشكلة، جرّب تاني",
  "Something went wrong, try again",
]);

export function localizeStoreError(raw: unknown, lang: Lang, kind: StoreErrorKind): string {
  const msg = typeof raw === "string" ? raw.trim() : "";
  if (!msg) return GENERIC[kind][lang];
  if (KNOWN_OWN.has(msg)) return msg;
  const known = KNOWN_EN[msg];
  if (known) return lang === "ar" ? msg : known;
  for (const p of PATTERNS) {
    const m = msg.match(p.re);
    if (m) return lang === "ar" ? msg : p.en(m);
  }
  // غير معروف: رسالة عامة بلغة الصفحة، مش النص الخام من القاعدة —
  // حتى لو النص الخام إنجليزي (رسالة Postgres مثلًا).
  return GENERIC[kind][lang];
}
