// بيتحكم في كوكيز المعاينة بس: بيحط المسودة اللي الأدمن بعتها، أو بيشيلها.
// مفيش أي حفظ في قاعدة البيانات هنا — لو الحفظ اتشال، مفيش أي أثر بيفضل.
import { NextResponse } from "next/server";
import { PREVIEW_CHUNK, PREVIEW_COOKIE, PREVIEW_MAX_AGE, PREVIEW_MAX_PARTS, PREVIEW_PARTS } from "@/lib/preview";
import { readJsonLimited } from "@/lib/limitedBody";

export const dynamic = "force-dynamic";

// الكوكي متسابة على مسار /preview بس: المتصفح نفسه مش هيبعتها لصفحة عادية،
// فمستحيل مسودة المالك تظهر لزائر أو على الصفحة الحقيقية.
const COOKIE_PATH = "/preview";

function clear(res: NextResponse) {
  for (let i = 0; i < PREVIEW_MAX_PARTS; i++) res.cookies.set(`${PREVIEW_COOKIE}_${i}`, "", { path: COOKIE_PATH, maxAge: 0 });
  res.cookies.set(PREVIEW_PARTS, "", { path: COOKIE_PATH, maxAge: 0 });
  return res;
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== req.headers.get("host")) return NextResponse.json({ ok: false, error: "bad_origin" }, { status: 403 }); }
    catch { return NextResponse.json({ ok: false, error: "bad_origin" }, { status: 403 }); }
  }
  // المسودة اللي تقدر تدخل الكوكيز أصلًا سقفها ~36KB مرمّزة، فجسم أكبر
  // من 64KB مش هيعدّي بأي حال — بيترفض وهو بيتبث بدل ما يتحمّل كله.
  const body = (await readJsonLimited(req, 64 * 1024)) as { values?: Record<string, unknown> } | null;
  const values = body?.values;
  if (!values || typeof values !== "object" || Array.isArray(values)) {
    return NextResponse.json({ ok: false, error: "values required" }, { status: 400 });
  }
  const entries = Object.entries(values);
  if (entries.length > 400) return NextResponse.json({ ok: false, error: "too_many_keys" }, { status: 413 });
  const clean: Record<string, string> = {};
  // أي مفتاح مش هيعدّي بيوقف المعاينة كلها وبيتسمّى، بدل ما يتحذف بصمت
  // والمالك يعاين النسخة الحية وهو فاكرها مسودته.
  const dropped: string[] = [];
  for (const [k, v] of entries) {
    if (typeof v === "string" && k.length <= 80 && v.length <= 20000) clean[k] = v;
    else dropped.push(k);
  }
  if (dropped.length) {
    return NextResponse.json({ ok: false, error: "dropped_keys", dropped }, { status: 413 });
  }
  const encoded = Buffer.from(JSON.stringify(clean), "utf8").toString("base64url");
  const parts: string[] = [];
  for (let i = 0; i < encoded.length; i += PREVIEW_CHUNK) parts.push(encoded.slice(i, i + PREVIEW_CHUNK));
  if (parts.length === 0) parts.push("");
  if (parts.length > PREVIEW_MAX_PARTS) {
    return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  }
  const res = clear(NextResponse.json({ ok: true, keys: Object.keys(clean).length, parts: parts.length, bytes: encoded.length }));
  parts.forEach((p, i) => res.cookies.set(`${PREVIEW_COOKIE}_${i}`, p, {
    path: COOKIE_PATH, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: PREVIEW_MAX_AGE,
  }));
  res.cookies.set(PREVIEW_PARTS, String(parts.length), { path: COOKIE_PATH, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: PREVIEW_MAX_AGE });
  return res;
}

export async function DELETE(req: Request) {
  // نفس فحص Origin بتاع POST: موقع تاني ما يمسحش معاينة المالك من متصفحه.
  const origin = req.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== req.headers.get("host")) return NextResponse.json({ ok: false, error: "bad_origin" }, { status: 403 }); }
    catch { return NextResponse.json({ ok: false, error: "bad_origin" }, { status: 403 }); }
  }
  return clear(NextResponse.json({ ok: true }));
}
