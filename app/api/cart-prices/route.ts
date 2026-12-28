// أسعار السلة الحالية — السلة بتسأل هنا كل ما تتفتح عشان ترجع لسعر المنتج
// الحقيقي لو العرض بدأ أو خلص وهي مفتوحة.
import { NextResponse } from "next/server";
import { currentPrices, currentBundles, currentVariantStock } from "@/lib/currentPrices";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { ids?: unknown; bundleIds?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? body!.ids.filter((x): x is string => typeof x === "string") : [];
  const bundleIds = Array.isArray(body?.bundleIds) ? body!.bundleIds.filter((x): x is string => typeof x === "string") : [];
  try {
    const [prices, bundles, stock] = await Promise.all([currentPrices(ids), currentBundles(bundleIds), currentVariantStock(ids)]);
    return NextResponse.json({ prices, bundles, stock });
  } catch {
    return NextResponse.json({ prices: {}, bundles: {}, stock: {} });
  }
}
