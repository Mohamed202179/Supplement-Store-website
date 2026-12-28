// ادعاء «تاريخ صلاحية واضح» كان ظاهر في نصوص الموقع، وتاريخ الصلاحية نفسه
// مش معروض على صفحة المنتج وشغله متأجل بقرار المالك («سيب تاريخ الصلاحيه
// مؤقتا دلوقتي»). قرار 2026-12-28: الصياغة تبقى حقيقية من غير ما نفتح شغل
// الصلاحية — فبنحذف شق الادعاء بس ونسيب «من موزع معتمد» زي ما هي.
// النص المخزّن في الأدمن ما بيتلمسش: التصحيح وقت العرض بس، وللجملة القديمة
// بالحرف. لو المالك كتب صياغته بنفسه، كلامه هو اللي يظهر.
import type { Lang } from "./types";

const PAIRS: { ar: [string, string][]; en: [string, string][] } = {
  ar: [
    ["كل منتج عندنا من موزع معتمد وبتاريخ صلاحية واضح.", "كل منتج عندنا من موزع معتمد."],
    ["كل منتج من موزع معتمد وبتاريخ صلاحية واضح.", "كل منتج من موزع معتمد."],
    ["كل المنتجات من موزعين معتمدين وبتحمل تاريخ صلاحية واضح.", "كل المنتجات من موزعين معتمدين."],
    [" وبتاريخ صلاحية واضح", ""],
    [" وبتحمل تاريخ صلاحية واضح", ""],
  ],
  en: [
    ["Everything comes from an authorized distributor with a clear expiry date.", "Everything comes from an authorized distributor."],
    ["Everything comes from authorized distributors with clear expiry dates.", "Everything comes from authorized distributors."],
    ["Every product comes from an authorized distributor with clear expiry dates.", "Every product comes from an authorized distributor."],
    [" with a clear expiry date", ""],
    [" with clear expiry dates", ""],
  ],
};

export function fixExpiryClaimWording(text: string, lang: Lang): string {
  if (!text) return text;
  let out = text;
  for (const [from, to] of PAIRS[lang]) {
    if (out.includes(from)) out = out.split(from).join(to);
  }
  return out;
}
