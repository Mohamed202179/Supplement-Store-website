import type { StoreBrand } from "../lib/brand";

export const bfit: StoreBrand = {
    slug: "bfit",
    name: { ar: "بي فيت", en: "B-fit" },
    // السطر اللي على اللوجو نفسه، بالقواعد الكبيرة زي ما هو مرسوم في الأرتورك.
    tagline: { ar: "ارفع أداءك", en: "ELEVATE YOUR PERFORMANCE" },
    heroTitle: { ar: "تمرّن أقوى. تعافَ أسرع.", en: "Train harder. Recover faster." },
    heroText: { ar: "أفضل ماركات المكملات العالمية في مكان واحد، شحن سريع وضمان الأصالة.", en: "Top global supplement brands in one place. Fast shipping and authenticity guaranteed." },
    palette: { 50: "#f6fee8", 100: "#e6fbc4", 500: "#5b9e12", 600: "#437a0a", 700: "#335f08", dark: "#0b0f06", darker: "#0b0f06", accent: "#b6f23a" },
    // Extracted from the owner's vector artboard, letterforms and figure exactly as drawn.
    // The full mark is the only lockup: he kept the figure inside the B, so there is no wordmark-alone or figure-alone variant.
    // The header and footer sit on #0b0f06, so they use the white fill; the black fill sits beside it.
    // Tab and home-screen icons are the owner's poster image, cropped square as he asked: its own splash texture,
    // the wordmark and the ELEVATE YOUR PERFORMANCE line intact. No flat tile, no redrawing.
    // The header and footer keep the vector mark; a poster crop would not survive at 28px on the dark bar.
    logo: {
      mark: "/brands/bfit/full-mark-white.svg",
      lockup: "/brands/bfit/full-mark-white.svg",
      favicon: "/brands/bfit/favicon.png",
      icon192: "/brands/bfit/icon-192.png",
      icon512: "/brands/bfit/icon-512.png",
      apple: "/brands/bfit/apple-touch-icon.png",
    },
    logoHasName: true,
    logoLetter: "B",
    whatsapp: "201000000000", email: "hello@bfit.example", phone: "+20 100 000 0000", instagram: "bfit.eg",
    address: { ar: "الإسكندرية، مصر", en: "Alexandria, Egypt" }, hours: { ar: "يوميًا من 11 ص إلى 12 ص", en: "Daily 11 AM to 12 AM" },
    stores: [
      { name: { ar: "بي فيت - سموحة", en: "B-fit - Smouha" }, city: { ar: "الإسكندرية", en: "Alexandria" }, address: { ar: "شارع فوزي معاذ، سموحة", en: "Fawzy Moaz St, Smouha" }, phone: "+20 100 000 0003" },
    ],
  data: { schema: "bfit" },
  // Shown to the buyer at checkout. PLACEHOLDERS: real values must come from the owner.
  payment: {
    methods: ["instapay", "vodafone_cash", "cod"],
    instapay: { handle: "TODO-instapay-handle" },
    vodafoneCash: { number: "TODO-vodafone-cash-number" },
    note: { ar: "حوّل المبلغ وابعت صورة التحويل على واتساب لتأكيد الطلب.", en: "Transfer the amount and send the receipt on WhatsApp to confirm." },
  },
  commerce: { shippingFlat: 60, freeFrom: 1500 },
};
