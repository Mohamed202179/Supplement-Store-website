// قراءة مسودة المعاينة من الكوكيز (سيرفر بس): المالك بيعدّل في الأدمن من غير ما
// يحفظ، والقيم دي بتتبعت في كوكيز مؤقتة على متصفحه هو بس، ومتسابة على مسار
// /preview فمستحيل تظهر في صفحة عادية أو لزائر.
import { cookies } from "next/headers";
import { PREVIEW_COOKIE, PREVIEW_MAX_PARTS, PREVIEW_PARTS } from "./previewDraft";

export * from "./previewDraft";

export function readPreviewDraft(): Record<string, string> | null {
  try {
    const jar = cookies();
    const n = Number(jar.get(PREVIEW_PARTS)?.value || 0);
    if (!Number.isFinite(n) || n <= 0 || n > PREVIEW_MAX_PARTS) return null;
    let raw = "";
    for (let i = 0; i < n; i++) raw += jar.get(`${PREVIEW_COOKIE}_${i}`)?.value ?? "";
    if (!raw) return null;
    const json = Buffer.from(raw, "base64url").toString("utf8");
    const parsed = JSON.parse(json) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === "string") out[k] = v;
    }
    return out;
  } catch {
    return null;
  }
}

