// مسودة المعاينة: المالك بيعدّل في الأدمن من غير ما يحفظ، والمعاينة بتبعت القيم
// دي في كوكيز مؤقتة (٥ دقايق) على المتصفح بتاعه هو بس. مفيش أي كتابة في قاعدة
// البيانات، ومفيش زائر تاني بيشوفها، ولما يقفل المعاينة الكوكيز بتتشال.
import { cookies } from "next/headers";

export const PREVIEW_COOKIE = "dd_preview";
export const PREVIEW_PARTS = "dd_preview_n";
export const PREVIEW_MAX_AGE = 600; // 10 دقايق

// الكوكي الواحد أقصى طوله ~4 كيلو، فالمسودة بتتقسم على أكتر من كوكي.
export const PREVIEW_CHUNK = 3000;
export const PREVIEW_MAX_PARTS = 12;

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
