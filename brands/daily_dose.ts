import type { StoreBrand } from "../lib/brand";

export const dailyDose: StoreBrand = {
    slug: "daily_dose",
    name: { ar: "ديلي دوز", en: "Daily Dose" },
    tagline: { ar: "مكملات أصلية لأهدافك اليومية", en: "Authentic supplements for your daily goals" },
    heroTitle: { ar: "جرعتك اليومية من القوة", en: "Your daily dose of strength" },
    heroText: { ar: "بروتين وكرياتين وفيتامينات أصلية 100% بأسعار واضحة وتوصيل لكل المحافظات.", en: "100% authentic protein, creatine and vitamins with clear prices and nationwide delivery." },
    // Sampled from the Daily Dose logo (white mark on a navy-to-royal gradient).
    palette: { 50: "#eef1fe", 100: "#dee3fd", 500: "#3532c7", 600: "#2a28a0", 700: "#19175e", dark: "#14123a", darker: "#090820", accent: "#7e8cff" },
    logo: { mark: "/brand/dd-mark-white.png", lockup: "/brand/dd-lockup-white.png", favicon: "/brand/dd-favicon.ico", icon192: "/brand/dd-icon-192.png", icon512: "/brand/dd-icon-512.png", apple: "/brand/dd-apple-180.png" },
    logoLetter: "D",
    whatsapp: "201000000000", email: "hello@dailydose.example", phone: "+20 100 000 0000", instagram: "dailydose.eg",
    address: { ar: "القاهرة، مصر", en: "Cairo, Egypt" }, hours: { ar: "يوميًا من 10 ص إلى 11 م", en: "Daily 10 AM to 11 PM" },
    stores: [
      { name: { ar: "ديلي دوز - مدينة نصر", en: "Daily Dose - Nasr City" }, city: { ar: "القاهرة", en: "Cairo" }, address: { ar: "شارع مصطفى النحاس، مدينة نصر", en: "Mostafa El Nahas St, Nasr City" }, phone: "+20 100 000 0001" },
      { name: { ar: "ديلي دوز - المعادي", en: "Daily Dose - Maadi" }, city: { ar: "القاهرة", en: "Cairo" }, address: { ar: "شارع 9، المعادي", en: "Street 9, Maadi" }, phone: "+20 100 000 0002" },
    ],
  data: { schema: "daily_dose" },
  // قسم Accessories في متجر Daily Dose (نفس الـ id اللي في storefront_categories).
  // الزرار التاني في الهيرو بيرجع له لو الهدف المحفوظ بقى مش موجود.
  defaultHeroCategory: "521c2647-13ce-45e8-96b5-6c774a3cf807",
  // Shown to the buyer at checkout. PLACEHOLDERS: real values must come from the owner.
  payment: {
    methods: ["instapay", "vodafone_cash", "cod"],
    instapay: { handle: "TODO-instapay-handle" },
    vodafoneCash: { number: "TODO-vodafone-cash-number" },
    note: { ar: "حوّل المبلغ وابعت صورة التحويل على واتساب لتأكيد الطلب.", en: "Transfer the amount and send the receipt on WhatsApp to confirm." },
  },
  commerce: { shippingFlat: 60, freeFrom: 1500 },
};
