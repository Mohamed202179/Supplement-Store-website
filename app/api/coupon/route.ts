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
      if (store.size >= MAX_ENTRIES) store.delete(store.keys().next().value as string);
    }
    b = { failures: [], attempts: [] };
    store.set(ip, b);
  }
  b.failures = b.failures.filter((t) => now - t < WINDOW_MS);
  b.attempts = b.attempts.filter((t) => now - t < WINDOW_MS);
  return b;
}

export async function POST(req: NextRequest) {
  const fail = (kind: "rejected" | "unavailable", error: string, status: number) =>
    NextResponse.json({ ok: false, kind, error }, { status, headers: { "Cache-Control": "no-store" } });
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

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim()
    || req.headers.get("x-real-ip")?.trim() || "unknown";
  const now = Date.now();
  const bucket = bucketFor(ip, now);
  if (bucket.failures.length >= MAX_FAILURES || bucket.attempts.length >= MAX_ATTEMPTS) {
    // نوع unavailable عشان كوبون محفوظ صحيح ما يتمسحش بسبب الحظر
    // المؤقت؛ العميل بيستنى وبيجرّب تاني.
    return fail("unavailable", "محاولات كتير على الكوبون، استنى شوية وجرّب تاني", 429);
  }
  bucket.attempts.push(now);

  const result = await checkCouponOnServer(code, subtotal);
  if (result.ok) {
    bucket.failures = [];
    return NextResponse.json(
      { ok: true, code: result.code, discount: result.discount },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  if (result.kind === "rejected") bucket.failures.push(now);
  return fail(result.kind, result.error, result.kind === "rejected" ? 400 : 502);
}
