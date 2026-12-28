// خانة التاريخ في الأدمن (YYYY-MM-DD) معناها يوم كامل بتوقيت القاهرة:
// البداية أول اليوم والنهاية آخره. إرسال التاريخ الخام كان بيخزّنه
// منتصف ليل UTC، فـ«لحد 31» ينتهي فجر يوم 31 بتوقيت القاهرة.
function cairoOffsetMs(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo", hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value || 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

function cairoDayBoundary(day: string, end: boolean): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day || "");
  if (!m) return null;
  const guess = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), end ? 23 : 0, end ? 59 : 0, end ? 59 : 0);
  // الإزاحة بتتقاس عند التخمين وبعدين تتصحح مرة، عشان حدود التوقيت الصيفي.
  let at = guess - cairoOffsetMs(new Date(guess));
  at = guess - cairoOffsetMs(new Date(at));
  return new Date(at).toISOString();
}

export const cairoDayStart = (day: string) => cairoDayBoundary(day, false);
export const cairoDayEnd = (day: string) => cairoDayBoundary(day, true);
