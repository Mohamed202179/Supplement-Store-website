import { NextRequest, NextResponse } from "next/server";
import { getSiteContent } from "@/lib/site";
import { checkCoupon } from "@/lib/pricing";

// كود عرض الترحيب ما بيتبعتش في payload الصفحات خالص: بيظهر هنا بس لعميل
// مسجل وإيميله مؤكد فعلًا (نفس شرط صفحة الحساب)، وبيتأكد إنه كوبون شغال
// قبل ما يرجع. زائر أو إيميل غير مؤكد = مفيش كود.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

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
    });
    if (!r.ok) return fail();
    user = await r.json();
  } catch { return fail(502); }
  if (!user?.email_confirmed_at && !user?.confirmed_at) return fail(403);

  const site = await getSiteContent();
  const { code, percent } = site.offer;
  if (!code) return NextResponse.json({ ok: true, code: "", percent: 0 }, { headers: { "Cache-Control": "no-store" } });
  try {
    const c = await checkCoupon(code, 1000);
    const pct = Math.round((c.discount / 1000) * 100);
    return NextResponse.json(
      { ok: true, code: c.code, percent: pct > 0 && pct < 100 ? pct : percent },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ ok: true, code: "", percent: 0 }, { headers: { "Cache-Control": "no-store" } });
  }
}
