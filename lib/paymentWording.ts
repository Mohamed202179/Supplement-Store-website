// تصحيح كلام قديم عن الدفع لسه موجود في محتوى المالك.
// المالك فعّل التلات طرق (إنستا باي / فودافون كاش / الدفع عند الاستلام)، والنص
// المحفوظ في الإعدادات وفي صفحة الأسئلة الشائعة لسه بيقول «قريبًا».
// القاعدة: النص المحفوظ بتاعه هو الأساس. بنستبدل الجملة القديمة بالحرف بس لو
// لسه موجودة زي ما هي؛ أول ما يعدّلها بنفسه في الأدمن الجملة ما بتتطابقش،
// فالنص بتاعه هو اللي يظهر. يعني مش بنكتب فوق كلامه، بنصلّح جملة بايتة.
import type { Lang } from "./types";

const PAIRS: { ar: [string, string]; en: [string, string] }[] = [
  {
    ar: ["الدفع عند الاستلام قريبًا", "الدفع عند الاستلام متاح الآن • تحويل إنستا باي وفودافون كاش"],
    en: ["Cash on delivery coming soon", "Cash on delivery available now • InstaPay and Vodafone Cash transfers"],
  },
  {
    ar: ["طرق الدفع لسه بتتحدد وهنعلنها قريب.", "أيوه، الدفع عند الاستلام متاح. وكذلك تقدر تحوّل على إنستا باي أو فودافون كاش، والأرقام بتظهرلك في صفحة الدفع."],
    en: ["Payment methods are still being decided and will be announced soon.", "Yes. Cash on delivery is available, and you can also transfer via InstaPay or Vodafone Cash — the numbers are shown on the checkout page."],
  },
];

export function fixPaymentWording(text: string, lang: Lang): string {
  if (!text) return text;
  let out = text;
  for (const p of PAIRS) {
    const [from, to] = p[lang];
    if (out.includes(from)) out = out.split(from).join(to);
  }
  return out;
}
