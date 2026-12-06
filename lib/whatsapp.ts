// لينك واتساب واحد لكل الموقع. wa.me بياخد أرقام بس، فبنشيل + والمسافات والشرطات
// من الرقم اللي المالك حافظه قبل ما نركّب اللينك — الرقم نفسه ما بيتغيّرش في أي مكان.
export function waLink(number: string | null | undefined, text?: string): string {
  const digits = String(number ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return text
    ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${digits}`;
}
