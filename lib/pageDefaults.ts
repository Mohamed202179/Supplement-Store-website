// نصوص صفحات الشحن والأسئلة والتواصل اللي الموقع بيعرضها دلوقتي، بنفس الكلام بالظبط.
// بتستخدم كقيمة افتراضية قبل ما ملف الـ SQL يتشغّل، وبعد كده بقت صفوف في web_pages بيعدّلها المالك.
import type { L10n } from "./types";

export type EditablePageSlug = "about" | "returns" | "terms" | "shipping" | "faq" | "contact";

export const PAGE_DEFAULTS: Partial<Record<EditablePageSlug, { title: L10n; body: L10n }>> = {
  shipping: {
    title: { ar: "الشحن والاسترجاع", en: "Shipping & returns" },
    body: {
      // أرقام الشحن بتتحسب من إعدادات المتجر: {flat} = سعر الشحن، {free} = حد الشحن المجاني.
      ar: [
        "## الشحن",
        "رسوم الشحن {flat} ج.م، ومجاني للطلبات فوق {free} ج.م.",
        "## الاسترجاع",
        "استرجاع خلال 14 يوم للمنتجات المقفولة وبحالتها الأصلية.",
        "الأرقام والسياسات هنا مؤقتة وتتعدل حسب سياسة كل براند.",
      ].join("\n\n"),
      en: [
        "## Shipping",
        "Shipping is LE {flat}, free over LE {free}.",
        "## Returns",
        "14-day returns for sealed products in original condition.",
        "Numbers and policies here are placeholders to be set per brand.",
      ].join("\n\n"),
    },
  },
  faq: {
    title: { ar: "الأسئلة الشائعة", en: "FAQ" },
    body: {
      ar: [
        "## هل المنتجات أصلية؟",
        "أيوه، كل المنتجات من موزعين معتمدين وبتحمل تاريخ صلاحية واضح.",
        "## مدة التوصيل؟",
        "من 1 إلى 3 أيام عمل داخل القاهرة والجيزة، ومن 3 إلى 5 للمحافظات.",
        "## هل في دفع عند الاستلام؟",
        "طرق الدفع لسه بتتحدد وهنعلنها قريب.",
        "## إزاي أرجّع منتج؟",
        "خلال 14 يوم لو المنتج مقفول وبحالته الأصلية.",
        "## إزاي أختار البروتين المناسب؟",
        "كلمنا على واتساب ونرشحلك حسب هدفك وميزانيتك.",
      ].join("\n\n"),
      en: [
        "## Are the products authentic?",
        "Yes. Everything comes from authorized distributors with clear expiry dates.",
        "## How long is delivery?",
        "1 to 3 business days in Cairo and Giza, 3 to 5 for other governorates.",
        "## Is cash on delivery available?",
        "Payment methods are still being decided and will be announced soon.",
        "## How do I return an item?",
        "Within 14 days if sealed and in original condition.",
        "## How do I pick the right protein?",
        "Message us on WhatsApp and we will recommend based on your goal and budget.",
      ].join("\n\n"),
    },
  },
  contact: {
    title: { ar: "تواصل معنا", en: "Contact" },
    body: { ar: "بنرد خلال ساعات العمل.", en: "We reply during opening hours." },
  },
};
