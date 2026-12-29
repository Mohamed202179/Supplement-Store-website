import { NextRequest, NextResponse } from "next/server";
import { checkCouponOnServer } from "@/lib/couponServer";
import { readJsonLimitedResult } from "@/lib/limitedBody";

// حد محاولات تخمين الكوبون من السيرفر: فحص الكوبون كان بيروح من
// المتصفح لدالة قاعدة البيانات مباشرة بلا حد، فأي حد يقدر يجرّب
// أكواد بلا نهاية ويعرف الصح من رسائل الرفض المختلفة. دلوقتي الفحص
// بيعدّي هنا: محاولات فاشلة محدودة لكل IP في نافذة زمنية، وسقف
// إجمالي للمحاولات، ونجاح الكوبون بيصفّر عدّاد الفشل عشان العميل
// الشرعي ما يتحظرش من إعادة فحص كوبونه في السلة والدفع.
// العدّاد في ذاكرة نسخة السيرفر: حد فعلي ضد التخمين السريع، ومش
// بديل عن قفل النداء المباشر في قاعدة البيانات (sql/35) بعد إضافة
// المفتاح السري في Vercel.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 8;
const MAX_ATTEMPTS = 60;
const MAX_ENTRIES = 5000;

type Bucket = { failures: number[]; attempts: number[] };
const store: Map<string, Bucket> =
  (globalThis as any).__ddCouponRateLimit ?? ((globalThis as any).__ddCouponRateLimit = new Map());

function bucketFor(ip: string, now: number): Bucket {
  let b = store.get(ip);
  if (!b) {
    if (store.size >= MAX_ENTRIES) {
      for (const [k, v] of store) {
        if (v.attempts.every((t) => now - t >= WINDOW_MS)) store.delete(k);
        if (store.size < MAX_ENTRIES) break;
      }
      // لسه مليان: ما نطردش مدخل نشط محظور/قريب من الحظر — مهاجم يولّد
      // IPs كتير كان يقدر يطرد عدّاده هو ويصفّره. الضحية أقدم مدخل مش
      // محظور (فشله أقل من الحد)، ولو الكل محظور بنسمح بتجاوز مؤقت
      // لحد سقف صلب أربعة أضعاف عشان الذاكرة ما تكبرش بلا حد.
      if (store.size >= MAX_ENTRIES) {
        let victim: string | null = null;
        let victimLast = Number.POSITIVE_INFINITY;
        for (const [k, v] of store) {
          const fails = v.failures.filter((t) => now - t < WINDOW_MS).length;
          if (fails >= MAX_FAILURES) continue;
          const last = v.attempts.length ? Math.max(...v.attempts) : 0;
          if (last < victimLast) { victim = k; victimLast = last; }
        }
        if (victim !== null) store.delete(victim);
        else if (store.size >= MAX_ENTRIES * 4) store.delete(store.keys().next().value as string);
      }
    }
    b = { failures: [], attempts: [] };
    store.set(ip, b);
  }
  b.failures = b.failures.filter((t) => now - t < WINDOW_MS);
  b.attempts = b.attempts.filter((t) => now - t < WINDOW_MS);
  return b;
}

export async function POST(req: NextRequest) {
  const fail = (kind: "rejected" | "unavailable", error: string, status: number, extraHeaders?: Record<string, string>) =>
    NextResponse.json({ ok: false, kind, error }, { status, headers: { "Cache-Control": "no-store", ...extraHeaders } });
  const origin = req.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== req.headers.get("host")) return fail("rejected", "طلب غير صالح", 403); }
    catch { return fail("rejected", "طلب غير صالح", 403); }
  }
  const parsed = await readJsonLimitedResult(req, 4 * 1024);
  if (!parsed.ok) return fail("rejected", "طلب غير صالح", parsed.tooLarge ? 413 : 400);
  const body: any = parsed.value;
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("rejected", "طلب غير صالح", 400);
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const subtotal = typeof body.subtotal === "number" ? body.subtotal : NaN;
  if (!code || code.length > 40) return fail("rejected", "الكوبون غير صحيح", 400);
  if (!Number.isFinite(subtotal) || subtotal < 0 || subtotal > 1000000) return fail("rejected", "طلب غير صالح", 400);

  // x-real-ip الأول: المنصة (Vercel) بتحطه بنفسها من الاتصال، بينما أول
  // قيمة في x-forwarded-for ممكن العميل يزوّرها لو المنصة بتضيف IP
  // العميل آخر السلسلة — كل تخمينة بـIP وهمي جديد كانت هتعدّي الحد.
  // غياب x-real-ip (محلي/وكيل تاني) بيرجع لأول x-forwarded-for زي ما كان.
  const ip = req.headers.get("x-real-ip")?.trim()
    || (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim()
    || "unknown";
  const now = Date.now();
  const bucket = bucketFor(ip, now);
  if (bucket.failures.length >= MAX_FAILURES || bucket.attempts.length >= MAX_ATTEMPTS) {
    // نوع unavailable عشان كوبون محفوظ صحيح ما يتمسحش بسبب الحظر
    // المؤقت؛ العميل بيستنى وبيجرّب تاني. Retry-After بوقت خروج أقدم
    // محاولة/فشل من النافذة.
    const oldest = Math.min(
      bucket.failures.length >= MAX_FAILURES ? Math.min(...bucket.failures) : Number.POSITIVE_INFINITY,
      bucket.attempts.length >= MAX_ATTEMPTS ? Math.min(...bucket.attempts) : Number.POSITIVE_INFINITY,
    );
    const retryAfter = Number.isFinite(oldest)
      ? Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000))
      : Math.ceil(WINDOW_MS / 1000);
    return fail("unavailable", "محاولات كتير على الكوبون، استنى شوية وجرّب تاني", 429, { "Retry-After": String(retryAfter) });
  }
  bucket.attempts.push(now);
  // حجز فشل متوقع قبل الـawait: طلبات متوازية كتير كانت بتعدّي فحص الحد
  // كلها قبل ما أي فشل يتسجل، فالحد الفعلي في دفعة واحدة كان سقف
  // المحاولات مش ٨ فشل. الحجز بيتحرر لو النتيجة نجاح/عطل، وبيفضل
  // محسوب لو الرفض صريح. الأرقام نفسها (٨/٦٠/١٥ دقيقة) قرار المالك.
  bucket.failures.push(now);
  const releaseReservation = () => {
    const i = bucket.failures.indexOf(now);
    if (i >= 0) bucket.failures.splice(i, 1);
  };

  const result = await checkCouponOnServer(code, subtotal);
  if (result.ok) {
    bucket.failures = [];
    return NextResponse.json(
      { ok: true, code: result.code, discount: result.discount },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  releaseReservation();
  if (result.kind === "rejected") bucket.failures.push(now);
  return fail(result.kind, result.error, result.kind === "rejected" ? 400 : 502);
}
