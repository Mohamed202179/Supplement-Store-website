// لينك واتساب واحد لكل الموقع. wa.me بياخد أرقام بس، فبنشيل + والمسافات والشرطات
// من الرقم اللي المالك حافظه قبل ما نركّب اللينك — الرقم نفسه ما بيتغيّرش في أي مكان.
export function waLink(number: string | null | undefined, text?: string): string {
  let digits = String(number ?? "")
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
    .replace(/\D/g, "");
  // رقم مصري محلي (01…) من غير كود دولة بيتحول لدولي عند بناء الرابط بس؛
  // wa.me/01… رابط ميت، والمعروض للعميل ما بيتغيرش.
  if (digits.startsWith("0020")) digits = digits.slice(2);
  else if (/^01[0125]\d{8}$/.test(digits)) digits = "20" + digits.slice(1);
  if (!digits) return "";
  return text
    ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${digits}`;
}
