// ===== خدمة الموقع (Service Worker) لمتجر ديلي دوز =====
// الهدف: أي حد فاتح الموقع من الاختصار اللي على شاشة الموبايل يشوف آخر نسخة
// من غير ما يمسح أي حاجة. عشان كده التنقل بين الصفحات بيجيب الصفحة من الشبكة
// الأول (no-store)، والكاش بيتستخدم بس لو مفيش نت. وملفات البناء اللي اسمائها
// فيها بصمة بتتخزن كاش عادي لأن محتواها ما بيتغيرش.
// نسخة جديدة من الملف ده بتشيل الكاش القديم فورًا وبتاخد السيطرة على كل الصفحات
// المفتوحة (skipWaiting + clientsClaim)، فمفيش حاجة مستنية المستخدم يقفل التطبيق.
const VERSION = "dd-20261228-2";
const PAGES = VERSION + "-pages";
const FILES = VERSION + "-files";

self.addEventListener("install", () => {
  // مفيش انتظار: النسخة الجديدة تبقى جاهزة على طول.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    // نشيل أي كاش من نسخة قديمة.
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.indexOf(VERSION) !== 0).map((k) => caches.delete(k)));
    // ناخد السيطرة على الصفحات المفتوحة من غير ما المستخدم يعمل ريفريش.
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // نسخ صور التخزين المصغّرة (w400/w600/w1200 WebP برقم نسخة في اللينك):
  // التخزين بيرد private, no-cache فكل زيارة متكررة كانت بتعيد طلب كل صورة.
  // النسخ دي ثابتة المحتوى (أي استبدال بيرفع رقم ?v= في lib/images.ts)،
  // فبتتكاش كاش-الأول هنا. الأصول الخام واللينكات الخارجية بره الكاش تمامًا.
  const isVariantImg =
    url.hostname.endsWith(".supabase.co") &&
    url.pathname.indexOf("/storage/v1/object/public/") !== -1 &&
    /-w(400|600|1200)\.webp$/.test(url.pathname) &&
    url.searchParams.has("v");
  if (url.origin !== self.location.origin && !isVariantImg) return;
  // طلبات البيانات (RSC / بيانات المتجر) دايمًا من الشبكة.
  if (url.searchParams.has("_rsc")) return;

  // الصفحات: الشبكة الأول، والكاش بس لو الشبكة وقعت.
  if (req.mode === "navigate") {
    if (/^\/(ar|en)\/(admin|account|checkout|cart)(\/|$)/.test(url.pathname)) return;
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: "no-store" });
        if (fresh && fresh.ok) {
          const c = await caches.open(PAGES);
          c.put(req, fresh.clone());
        }
        return fresh;
      } catch {
        const cached = await caches.match(req);
        if (cached) return cached;
        return new Response("", { status: 503, statusText: "offline" });
      }
    })());
    return;
  }

  // ملفات ثابتة (بصمة في الاسم) وصور: كاش الأول، وبعدين الشبكة.
  const cacheable = isVariantImg || url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/brand/") || url.pathname.startsWith("/brand-logos/") || /\.(png|jpg|jpeg|webp|avif|svg|ico|woff2?)$/i.test(url.pathname);
  if (!cacheable) return;
  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    const fresh = await fetch(req);
    if (fresh && fresh.ok) {
      const c = await caches.open(FILES);
      c.put(req, fresh.clone());
    }
    return fresh;
  })());
});
