// أسعار السلة الحالية — السلة بتسأل هنا كل ما تتفتح عشان ترجع لسعر المنتج
// الحقيقي لو العرض بدأ أو خلص وهي مفتوحة.
import { NextResponse } from "next/server";
import { currentPrices, currentBundles, currentVariantStock } from "@/lib/currentPrices";

export const dynamic = "force-dynamic";

// السلة أقصاها ٥٠ سطرًا، فأي طلب أكبر من كده مش من السلة: بيترفض قبل
// الفلترة والمعالجة بدل ما مصفوفة ضخمة تتفلتر وتتقصّ بصمت.
const MAX_IDS = 50;
const MAX_BODY_BYTES = 32 * 1024;

const fail = (status: number) =>
  NextResponse.json(
    { ok: false, prices: {}, bundles: {}, stock: {} },
    { status, headers: { "Cache-Control": "no-store" } },
  );

export async function POST(req: Request) {
  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) return fail(413);
  const body = (await req.json().catch(() => null)) as { ids?: unknown; bundleIds?: unknown } | null;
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
