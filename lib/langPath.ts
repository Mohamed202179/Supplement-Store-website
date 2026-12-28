// تبديل اللغة بيفضل على نفس الصفحة: /ar/products/x → /en/products/x، ونفس الـquery
// (بحث، ترتيب، براند). لو الصفحة المكافئة مش موجودة في اللغة التانية بنروح للرئيسية
// بتاعتها بدل 404.
export type StoreLang = "ar" | "en";

export function langPath(path: string, target: StoreLang, search = ""): string {
  const mapped = /^\/(ar|en)(\/|$)/.test(path) ? path.replace(/^\/(ar|en)/, `/${target}`) : `/${target}`;
  return `${mapped}${search ? `?${search}` : ""}`;
}

// بيتأكد إن الصفحة موجودة قبل ما ينقل؛ مش موجودة = الرئيسية الإنجليزي/العربي.
export async function switchLang(
  push: (href: string) => void,
  path: string,
  target: StoreLang,
  search = ""
) {
  const href = langPath(path, target, search);
  try {
    const r = await fetch(href, { method: "HEAD" });
    if (r.ok) { push(href); return; }
  } catch { /* الشبكة وقعت: الرئيسية أأمن من 404 */ }
  push(`/${target}`);
}
