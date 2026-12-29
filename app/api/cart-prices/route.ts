// أسعار السلة الحالية — السلة بتسأل هنا كل ما تتفتح عشان ترجع لسعر المنتج
// الحقيقي لو العرض بدأ أو خلص وهي مفتوحة.
import { NextResponse } from "next/server";
import { currentPrices, currentBundles, currentVariantStock } from "@/lib/currentPrices";
import { readJsonLimited } from "@/lib/limitedBody";

export const dynamic = "force-dynamic";

// السلة أقصاها ٥٠ سطرًا، فأي طلب أكبر من كده مش من السلة: بيترفض قبل
// الفلترة والمعالجة بدل ما مصفوفة ضخمة تتفلتر وتتقصّ بصمت.
const MAX_IDS = 50;
const MAX_BODY_BYTES = 32 * 1024;

const fail = (status: number, extra?: Record<string, string>) =>
  NextResponse.json(
    { ok: false, prices: {}, bundles: {}, stock: {} },
    { status, headers: { "Cache-Control": "no-store", ...extra } },
  );

// حد محاولات سخي لكل IP (نفس نمط الكوبون/الطلبات): السلة الشرعية بتنده
// عند التحميل وكل فتح درج، فالحد واسع — المقصود إغراق رخيص بيضرب ٣
// استعلامات Supabase كل مرة ويزاحم طلبات العملاء، مش عميل بيتصفح.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 60;
const attempts: Map<string, number[]> =
  (globalThis as any).__ddCartPricesRateLimit ?? ((globalThis as any).__ddCartPricesRateLimit = new Map());

export async function POST(req: Request) {
  // من نفس الموقع بس زي باقي المسارات: Origin غريب = رفض.
  const origin = req.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== req.headers.get("host")) return fail(403); }
    catch { return fail(403); }
  }
  const ip = req.headers.get("x-real-ip")?.trim()
    || (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const now = Date.now();
  const bucket = (attempts.get(ip) ?? []).filter((ts) => now - ts < WINDOW_MS);
  if (bucket.length >= MAX_ATTEMPTS) {
    const retryAfter = Math.max(1, Math.ceil((Math.min(...bucket) + WINDOW_MS - now) / 1000));
    return fail(429, { "Retry-After": String(retryAfter) });
  }
  bucket.push(now);
  attempts.set(ip, bucket);
  if (attempts.size > 5000) {
    for (const [k, v] of attempts) {
      if (v.every((ts) => now - ts >= WINDOW_MS)) attempts.delete(k);
      if (attempts.size <= 5000) break;
    }
  }
  // حد بايتات فعلي بالبث، مش Content-Length المعلن بس.
  const body = (await readJsonLimited(req, MAX_BODY_BYTES)) as { ids?: unknown; bundleIds?: unknown } | null;
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail(400);
  if ((body.ids !== undefined && !Array.isArray(body.ids)) || (body.bundleIds !== undefined && !Array.isArray(body.bundleIds))) {
    return fail(400);
  }
  const rawIds = Array.isArray(body.ids) ? body.ids : [];
  const rawBundleIds = Array.isArray(body.bundleIds) ? body.bundleIds : [];
  if (rawIds.length > MAX_IDS || rawBundleIds.length > MAX_IDS || rawIds.length + rawBundleIds.length > MAX_IDS) {
    return fail(400);
  }
  const ids = rawIds.filter((x): x is string => typeof x === "string");
  const bundleIds = rawBundleIds.filter((x): x is string => typeof x === "string");
  // فشل مصدر واحد ما يضيّعش الباقي، بس الرد بيقول ok:false صراحة عشان
  // السلة تفرّق «الفشل» من «مفيش تحديث» وتعيد المحاولة عند الفتح الجاي،
  // بدل 200 وقواميس فارغة بتتقرأ كأن الأسعار ثابتة.
  const [pricesRes, bundlesRes, stockRes] = await Promise.allSettled([
    currentPrices(ids),
    currentBundles(bundleIds),
    currentVariantStock(ids),
  ]);
  const failed = [pricesRes, bundlesRes, stockRes].filter((r) => r.status === "rejected");
  if (failed.length) {
    console.error("[dd-cart-prices] price refresh partially failed:", failed.length, "of 3 sources");
  }
  return NextResponse.json(
    {
      ok: failed.length === 0,
      prices: pricesRes.status === "fulfilled" ? pricesRes.value : {},
      bundles: bundlesRes.status === "fulfilled" ? bundlesRes.value : {},
      stock: stockRes.status === "fulfilled" ? stockRes.value : {},
    },
    { status: failed.length ? 502 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
