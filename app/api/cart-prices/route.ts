// أسعار السلة الحالية — السلة بتسأل هنا كل ما تتفتح عشان ترجع لسعر المنتج
// الحقيقي لو العرض بدأ أو خلص وهي مفتوحة.
import { NextResponse } from "next/server";
import { currentPrices } from "@/lib/currentPrices";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? body!.ids.filter((x): x is string => typeof x === "string") : [];
  try {
    return NextResponse.json({ prices: await currentPrices(ids) });
  } catch {
    return NextResponse.json({ prices: {} });
  }
}
