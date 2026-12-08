import type { StoreBrand } from "../lib/brand";

export const mrSupplement: StoreBrand = {
  slug: "mr_supplement",
  name: { ar: "Mr Supplement", en: "Mr Supplement" },
  // السطر اللي تحت المونوجرام في اللوجو نفسه.
  tagline: { ar: "مكملات", en: "SUPPLEMENTS" },
  heroTitle: { ar: "كل احتياجاتك في مكان واحد", en: "Everything you need, in one place" },
  heroText: { ar: "اختار من المنتجات، ووصّل طلبك لحد باب البيت.", en: "Pick your products and get them delivered to your door." },
  // الهوية أبيض وأسود زي اللوجو: أسود أساسي، ورمادي فاتح كلون تمييز.
  palette: { 50: "#f5f5f5", 100: "#e5e5e5", 500: "#525252", 600: "#171717", 700: "#0a0a0a", dark: "#0a0a0a", darker: "#000000", accent: "#d4d4d4" },
  logo: {
    mark: "/brands/mr-supplement/mark.png",
    lockup: "/brands/mr-supplement/mark.png",
    favicon: "/brands/mr-supplement/favicon.png",
    icon192: "/brands/mr-supplement/icon-192.png",
    icon512: "/brands/mr-supplement/icon-512.png",
    apple: "/brands/mr-supplement/apple-touch-icon.png",
  },
  // اللوجو فيه المونوجرام بس من غير الاسم، فالاسم بيتكتب جنبه في الهيدر.
  logoHasName: false,
  // الهيدر: المونوجرام لوحده على اليمين وجنبه كلمة Supplement، والشريط مفضّى على الموبايل.
  header: { mark: "/brands/mr-supplement/mark-mono.png", word: "Supplement", compact: true },
  logoLetter: "M",
  // بيانات التواصل والعنوان: فاضية لحد ما المالك يكتبها من شاشة إعدادات الموقع.
  whatsapp: "", email: "", phone: "", instagram: "",
  address: { ar: "", en: "" },
  hours: { ar: "", en: "" },
  stores: [],
  data: { schema: "mr_supplement" },
  // طرق الدفع: بتتظبط من إعدادات الموقع. القيم دي مؤقتة.
  payment: {
    methods: ["instapay", "vodafone_cash", "cod"],
    instapay: { handle: "TODO-instapay-handle" },
    vodafoneCash: { number: "TODO-vodafone-cash-number" },
    note: { ar: "حوّل المبلغ وابعت صورة التحويل على واتساب لتأكيد الطلب.", en: "Transfer the amount and send the receipt on WhatsApp to confirm." },
  },
};
