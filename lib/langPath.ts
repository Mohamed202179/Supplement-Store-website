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
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch(langPath(path, target, search), { method: "HEAD", signal: ctrl.signal });
    clearTimeout(timer);
    if (r.ok) { push(href); return; }
    if (r.status === 404) { push(`/${target}`); return; }
    push(href);
  } catch { push(href); }
}
