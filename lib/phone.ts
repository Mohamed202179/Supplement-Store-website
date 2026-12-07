// لينك تليفون واحد لكل الموقع، زي helper الواتساب: بنحوّل نفس الرقم اللي العميل شايفه
// للينك، فمستحيل الرقم المعروض واللينك يختلفوا. بنشيل أي حاجة مش رقم (مسافات، شرطات،
// أقواس) ونسيب + لو الرقم بيبدأ بيها. الرقم نفسه ما بيتغيّرش في أي مكان.
export function telLink(number: string | null | undefined): string {
  const raw = String(number ?? "").trim();
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return `tel:${raw.startsWith("+") ? "+" : ""}${digits}`;
}
