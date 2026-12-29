// تبديل اللغة بيفضل على نفس الصفحة: /ar/products/x → /en/products/x، ونفس الـquery
// (بحث، ترتيب، براند). لو الصفحة المكافئة مش موجودة في اللغة التانية بنروح للرئيسية
// بتاعتها بدل 404.
export type StoreLang = "ar" | "en";

export function langPath(path: string, target: StoreLang, search = ""): string {
  const mapped = /^\/(ar|en)(\/|$)/.test(path) ? path.replace(/^\/(ar|en)/, `/${target}`) : `/${target}`;
  return `${mapped}${search ? `?${search}` : ""}`;
}

// بيتأكد إن الصفحة موجودة قبل ما ينقل؛ مش موجودة فعلًا (404) = الرئيسية
// الإنجليزي/العربي. عطل عابر في الفحص نفسه (مهلة/شبكة/5xx) ما يطردش العميل
// من صفحة صالحة: بنروح للمسار المكافئ المتوقع. الـhash بيعدي زي ما هو.
export async function switchLang(
  push: (href: string) => void,
  path: string,
  target: StoreLang,
  search = ""
) {
  const hash = typeof window !== "undefined" ? window.location.hash : "";
  const href = langPath(path, target, search) + hash;
  // سباق قصير بس: الصفحات موجودة باللغتين بنيويًا، فانتظار HEAD كامل
  // كان بيعلّق ضغطة اللغة على شبكة بطيئة ويرندر الهدف مرتين. 404 سريع
  // بس بيحوّل للرئيسية؛ غير كده بنتنقل على طول للمسار المكافئ.
  try {
    const ctrl = new AbortController();
    const head = fetch(langPath(path, target, search), { method: "HEAD", signal: ctrl.signal })
      .then((r) => r.status)
      .catch(() => 0);
    const status = await Promise.race([
      head,
      new Promise<number>((resolve) => setTimeout(() => resolve(0), 300)),
    ]);
    ctrl.abort();
    push(status === 404 ? `/${target}` : href);
  } catch { push(href); }
}
