// صور الموقع بتترفع من الشاشة على bucket site-images بصيغة WebP، ومعاها نسخة
// صغيرة اسمها <الاسم>-card.webp للكارت في القوايم.
// اللينك اللي بيتسجل في القاعدة هو الصورة الكبيرة، والكارت بيشتق اسم النسخة
// الصغيرة من نفس الاسم. صور تانية (اللي جاية من الـPOS أو لينك خارجي) مالهاش
// نسخة صغيرة، فبترجع زي ما هي.

// نفس bucket التخزين اللي في lib/admin.ts (STORAGE_BUCKET). مكتوب هنا كنص عشان
// الكومبوننتس ما تسحبش كود الشاشة معاها.
const UPLOAD_BUCKET_PATH = "/site-images/";

export function cardSrc(url: string): string {
  if (!url) return url;
  if (!url.includes(UPLOAD_BUCKET_PATH)) return url;
  if (!/\.webp$/i.test(url)) return url;
  if (/-card\.webp$/i.test(url)) return url;
  return url.replace(/\.webp$/i, "-card.webp");
}
