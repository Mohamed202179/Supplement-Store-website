// نصوص صفحات الشحن والأسئلة والتواصل اللي الموقع بيعرضها دلوقتي، بنفس الكلام بالظبط.
// بتستخدم كقيمة افتراضية قبل ما ملف الـ SQL يتشغّل، وبعد كده بقت صفوف في web_pages بيعدّلها المالك.
import type { L10n } from "./types";

export type EditablePageSlug = "about" | "returns" | "terms" | "shipping" | "faq" | "contact" | "privacy";

export const PAGE_DEFAULTS: Partial<Record<EditablePageSlug, { title: L10n; body: L10n }>> = {
  shipping: {
    title: { ar: "الشحن والتوصيل", en: "Shipping & delivery" },
    body: {
      // أرقام الشحن بتتحسب من إعدادات المتجر: {flat} = سعر الشحن، {free} = حد الشحن المجاني.
      ar: [
        "## الشحن",
        "رسوم الشحن {flat} ج.م، ومجاني للطلبات من {free} ج.م بعد الخصومات.",
        "## الاسترجاع",
        "استرجاع خلال ١٤ يوم للمنتجات المقفولة وبحالتها الأصلية.",
      ].join("\n\n"),
      en: [
        "## Shipping",
        "Shipping is LE {flat}, free from LE {free} after discounts.",
        "## Returns",
        "14-day returns for sealed products in original condition.",
      ].join("\n\n"),
    },
  },
  faq: {
    title: { ar: "الأسئلة الشائعة", en: "FAQ" },
    body: {
      ar: [
        "## هل المنتجات أصلية؟",
        "أيوه، كل المنتجات من موزعين معتمدين.",
        "## مدة التوصيل؟",
        "من ٣ إلى ٧ أيام عمل لكل المحافظات.",
        "## هل في دفع عند الاستلام؟",
        "طرق الدفع لسه بتتحدد وهنعلنها قريب.",
        "## إزاي أرجّع منتج؟",
        "خلال ١٤ يوم لو المنتج مقفول وبحالته الأصلية.",
        "## إزاي أختار البروتين المناسب؟",
        "كلمنا على واتساب ونرشحلك حسب هدفك وميزانيتك.",
      ].join("\n\n"),
      en: [
        "## Are the products authentic?",
        "Yes. Everything comes from authorized distributors.",
        "## How long is delivery?",
        "3 to 7 business days everywhere.",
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
  privacy: {
    title: { ar: "سياسة الخصوصية", en: "Privacy policy" },
    body: {
      ar: [
        "## مين إحنا",
        "الموقع ده بيتبعه Daily Dose Group، وهو المسؤول عن البيانات اللي بتتجمع عن طريق الموقع.",
        "## البيانات اللي بنجمعها",
        "- بيانات الطلب: الاسم، رقم التليفون، العنوان، والمحافظة.",
        "- بيانات الحساب: الإيميل وكلمة السر لو عملت حساب، وده بيخليك تتابع طلباتك.",
        "- تفاصيل الطلب نفسه: المنتجات، المقاس أو النكهة، والسعر.",
        "- رسايل التواصل: أي رسالة تبعتها من صفحة التواصل أو على واتساب.",
        "مش بنطلب منك أي بيانات عن صحتك، ومش بناخد بيانات كارت البنك على الموقع.",
        "## بنستخدم البيانات في إيه",
        "- تجهيز الطلب وتوصيله والتواصل معاك بخصوصه.",
        "- خدمة العملاء والاسترجاع والاستبدال.",
        "- الحسابات والمحاسبة والالتزامات الضريبية.",
        "## مين بيشوف البيانات",
        "البيانات بتوصل للي محتاجها عشان الطلب يوصلك بس: شركة الشحن اللي بتوصل الطلب، ومزود الدفع اللي بيستقبل التحويل، ومزود الاستضافة اللي الموقع شغال عليه. مش بنبيع بياناتك ولا بنشاركها مع حد للإعلانات.",
        "## الكوكيز",
        "بنستخدم كوكيز ضرورية بس: السلة، وتسجيل الدخول بتاع حسابك، وتفضيل اللغة. من غيرها الموقع مش هيشتغل صح. مش بنستخدم كوكيز إعلانات.",
        "## مدة الاحتفاظ",
        "بنحتفظ ببيانات الطلب للمدة اللي الخدمة والالتزامات المحاسبية والضريبية بتحتاجها. تقدر تطلب مسح بيانات حسابك في أي وقت.",
        "## حقوقك",
        "- تعرف إيه البيانات اللي عندنا عنك.",
        "- تطلب تصحيح بيانات غلط.",
        "- تطلب مسح بياناتك، مع مراعاة الالتزامات المحاسبية والضريبية.",
        "## التحديثات والتواصل",
        "لو السياسة اتغيرت بنحدّث التاريخ اللي تحت. لأي طلب بخصوص بياناتك كلّمنا على Info@dailydosegroup.com أو على +20 1090663336.",
        "آخر تحديث: ٢٦ ديسمبر ٢٠٢٦.",
      ].join("\n\n"),
      en: [
        "## Who we are",
        "This site is run by Daily Dose Group, which is responsible for the data collected through it.",
        "## What we collect",
        "- Order details: name, phone number, address and governorate.",
        "- Account details: email and password if you create an account, so you can follow your orders.",
        "- The order itself: products, size or flavour, and price.",
        "- Messages you send from the contact page or on WhatsApp.",
        "We do not ask for health information, and we never take card details on this site.",
        "## What we use it for",
        "- Preparing and delivering your order and contacting you about it.",
        "- Customer service, returns and exchanges.",
        "- Accounting, bookkeeping and tax obligations.",
        "## Who can see it",
        "Only the parties needed to get your order to you: the courier delivering it, the payment provider receiving your transfer, and the hosting provider running the site. We never sell your data or share it for advertising.",
        "## Cookies",
        "We use essential cookies only: your cart, your account sign-in and your language choice. The site cannot work properly without them. No advertising cookies.",
        "## How long we keep it",
        "Order data is kept for as long as the service and our accounting and tax obligations require. You can ask us to delete your account data at any time.",
        "## Your rights",
        "- Ask what data we hold about you.",
        "- Ask us to correct wrong details.",
        "- Ask us to delete your data, subject to accounting and tax obligations.",
        "## Changes and contact",
        "If this policy changes we update the date below. For any request about your data, contact Info@dailydosegroup.com or +20 1090663336.",
        "Last updated: 26 December 2026.",
      ].join("\n\n"),
    },
  },
};

