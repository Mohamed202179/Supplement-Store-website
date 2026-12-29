import { NextRequest, NextResponse } from "next/server";
import { getSiteContent } from "@/lib/site";
import { checkCouponOnServer } from "@/lib/couponServer";

// كود عرض الترحيب ما بيتبعتش في payload الصفحات خالص: بيظهر هنا بس لعميل
// مسجل وإيميله مؤكد فعلًا (نفس شرط صفحة الحساب)، وبيتأكد إنه كوبون شغال
// قبل ما يرجع. زائر أو إيميل غير مؤكد = مفيش كود.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// مهلة نداء خدمة التوكن: تعليقها ما يعلّقش طلب الكود.
function timeoutSignal(ms: number): AbortSignal {
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}

export async function POST(req: NextRequest) {
  const fail = (status = 401) =>
    NextResponse.json({ ok: false }, { status, headers: { "Cache-Control": "no-store" } });
  const origin = req.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== req.headers.get("host")) return fail(403); }
    catch { return fail(403); }
  }
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (token.split(".").length !== 3) return fail();
  if (!URL_ || !KEY) return fail(500);
  let user: any;
  try {
    const r = await fetch(`${URL_}/auth/v1/user`, {
      headers: { apikey: KEY, Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: timeoutSignal(8000),
    });
    if (!r.ok) return fail();
    user = await r.json();
  } catch (e) {
    console.error("[dd-offer] auth user request failed:", e instanceof Error ? e.message : "unknown");
    return fail(502);
  }
  if (!user?.email_confirmed_at && !user?.confirmed_at) return fail(403);

  let site;
  try {
    site = await getSiteContent();
  } catch (e) {
    console.error("[dd-offer] site content read failed:", e instanceof Error ? e.message : "unknown");
    return fail(502);
  }
  const { code, percent } = site.offer;
  if (!code) return NextResponse.json({ ok: true, code: "", percent: 0 }, { headers: { "Cache-Control": "no-store" } });
  try {
    // فحص صلاحية بس من غير حد ١٠٠٠ المصطنع: كوبون حدّه الأدنى أكبر من
    // ١٠٠٠ كان بيختفي رغم إنه شغال، ونسبة المبلغ الثابت كانت بتتحسب
    // من ١٠٠٠. النسبة بترجع من إعدادات المالك كما هي.
    const c = await checkCouponOnServer(code, 1000000);
    if (!c.ok) throw new Error(c.error);
    return NextResponse.json(
      { ok: true, code: c.code, percent },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    // كوبون مش شغال/فحص فاشل: الكود ما يرجعش (ما نوعدش بخصم مش مؤكد)
    // والفشل بيتلوّج بوسم واضح بدل الصمت.
    console.error("[dd-offer] welcome coupon probe failed; withholding code:", e instanceof Error ? e.message : "unknown");
    return NextResponse.json({ ok: true, code: "", percent: 0 }, { headers: { "Cache-Control": "no-store" } });
  }
}
