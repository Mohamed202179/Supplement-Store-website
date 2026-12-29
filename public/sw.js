// ===== خدمة الموقع (Service Worker) لمتجر ديلي دوز =====
// الهدف: أي حد فاتح الموقع من الاختصار اللي على شاشة الموبايل يشوف آخر نسخة
// من غير ما يمسح أي حاجة. عشان كده التنقل بين الصفحات بيجيب الصفحة من الشبكة
// الأول (no-store)، والكاش بيتستخدم بس لو مفيش نت. وملفات البناء اللي اسمائها
// فيها بصمة بتتخزن كاش عادي لأن محتواها ما بيتغيرش.
// نسخة جديدة من الملف ده بتشيل الكاش القديم فورًا وبتاخد السيطرة على كل الصفحات
// المفتوحة (skipWaiting + clientsClaim)، فمفيش حاجة مستنية المستخدم يقفل التطبيق.
const VERSION = "dd-20261229-16";
const PAGES = VERSION + "-pages";
// كاش الصور والملفات ثابت الاسم عبر النسخ: مصغّرات التخزين محتواها مربوط
// برقم ?v= في الرابط، فمسحها مع كل نشر كان بيخلي أول زيارة بعد النشر
// تعيد تنزيل كل صورة شافها العميل. كاش الصفحات وحده مربوط بالنسخة،
// والملفات ذات البصمة بتتقلم بسقفها بدل الحذف الكامل (صفحة قديمة مفتوحة
// ما تلاقيش الـchunks بتاعتها اتمسحت من تحتها).
const FILES = "dd-files-v1";
// كاش منفصل لملفات البناء/الخطوط: كاش واحد بسقف 300 كان بيخلط chunks
// بصور منتجات، فتصفح ~130 منتج يطرد كود النسخة الحالية ويخلي صفحة
// مكاشة أوفلاين واجهة ميتة بلا JS.
const BUILD = "dd-build-v1";
// سقوف مدخلات لكل كاش: تقليم FIFO (الأقدم الأول) عند كل كتابة، عشان الكاش
// ما يكبرش لحد ما المتصفح يطرد أصل الموقع كله.
const CAPS = { [PAGES]: 60, [FILES]: 300, [BUILD]: 160 };
async function putTrimmed(cacheName, req, res) {
  const c = await caches.open(cacheName);
  // حذف قبل الإدخال بيجدّد موضع المفتاح: إعادة كتابة صورة مستخدمة يوميًا
  // ما تفضلش «الأقدم» وتتطرد أول ما الكاش يتملي.
  await c.delete(req).catch(() => {});
  await c.put(req, res);
  // التقليم مع كل كتابة: عدّاد في الذاكرة كان بيتصفّر لما المتصفح يقتل
  // الـSW بعد خمول قصير، فتصفح بطيء (صفحة كل دقيقة) عمره ما وصل لعتبة
  // التقليم والسقوف اتفلتت. تعداد لحد 300 مفتاح أرخص من تنزيل صورة واحدة.
  const keys = await c.keys();
  const cap = CAPS[cacheName] || 300;
  for (let i = 0; i < keys.length - cap; i++) await c.delete(keys[i]);
}

self.addEventListener("install", (event) => {
  // مفيش انتظار: النسخة الجديدة تبقى جاهزة على طول.
  self.skipWaiting();
  // precache خفيف لصفحتي البداية: أول فتح أوفلاين من الهوم سكرين يلاقي
  // الرئيسية مكاشة. التنقل نفسه يفضل شبكة-أولًا، فلا سعر قديم أونلاين.
  event.waitUntil((async () => {
    for (const path of ["/ar/", "/en/"]) {
      try {
        const fresh = await fetch(path, { cache: "no-store" });
        if (fresh && fresh.ok) await putTrimmed(PAGES, new Request(path), fresh.clone());
      } catch { /* أوفلاين وقت التثبيت: الصفحة تتكاش عند أول زيارة */ }
    }
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    // نشيل كاش صفحات النسخ القديمة بس؛ كاش الملفات/الصور الثابت يفضل.
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== PAGES && k !== FILES && k !== BUILD).map((k) => caches.delete(k)));
    // ناخد السيطرة على الصفحات المفتوحة من غير ما المستخدم يعمل ريفريش.
    await self.clients.claim();
  })());
});

function offlinePage(url) {
  const en = url.pathname.indexOf("/en/") === 0 || url.pathname === "/en";
  const title = en ? "No connection right now" : "مفيش نت دلوقتي";
  const text = en
    ? "Check your connection and try again. Pages you opened before still work offline."
    : "اتأكد من النت وحاول تاني. الصفحات اللي فتحتها قبل كده بتشتغل من غير نت.";
  const btn = en ? "Try again" : "حاول تاني";
  const html = "<!doctype html><html lang=\"" + (en ? "en" : "ar") + "\" dir=\"" + (en ? "ltr" : "rtl") + "\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + title + "</title><style>body{margin:0;min-height:100svh;display:grid;place-items:center;background:#090820;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}h1{font-size:24px;margin:0 0 10px}p{margin:0 0 22px;color:#cfd2ff;line-height:1.7}button{background:#7E8CFF;color:#000;border:0;border-radius:999px;padding:12px 28px;font-size:16px;font-weight:700;cursor:pointer}</style></head><body><main><h1>" + title + "</h1><p>" + text + "</p><button onclick=\"location.reload()\">" + btn + "</button></main></body></html>";
  return new Response(html, { status: 503, statusText: "offline", headers: { "Content-Type": "text/html; charset=utf-8" } });
}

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
    /-w(400|600|1200)\.(webp|jpg)$/.test(url.pathname) &&
    url.searchParams.has("v");
  if (url.origin !== self.location.origin && !isVariantImg) return;
  // طلبات البيانات (RSC / بيانات المتجر) دايمًا من الشبكة.
  if (url.searchParams.has("_rsc")) return;

  // الصفحات: الشبكة الأول، والكاش بس لو الشبكة وقعت.
  if (req.mode === "navigate") {
    // مسودة معاينة الأدمن ما تتكاشش أبدًا (ممكن تبقى متاحة أوفلاين على جهاز مشترك).
    if (url.pathname.startsWith("/preview/")) return;
    // البحث كمان بره كاش الصفحات: مصطلحات بحث العميل ما تتخزنش على جهاز مشترك.
    if (/^\/(ar|en)\/(admin|account|checkout|cart|search)(\/|$)/.test(url.pathname)) {
      // المستثناة من الكاش للخصوصية كانت بتقع أوفلاين على صفحة خطأ
      // المتصفح: شبكة-أولًا من غير أي كاش، وعند الفشل صفحة الأوفلاين
      // الودودة نفسها (continue20).
      event.respondWith(fetch(req, { cache: "no-store" }).catch(() => offlinePage(url)));
      return;
    }
    // مفتاح كاش الصفحة المسار بس من غير query: تركيبات فلاتر الأقسام
    // (?brand=&sort=) و?v= النوع HTML بتاعها واحد والقائمة بتقرأ
    // الباراميترات من الرابط في المتصفح، فكل تركيبة مدخل لوحدها كانت
    // بتطرد الرئيسية والمنتجات من سقف الـ60، وأوفلاين نفس الصفحة
    // بتركيبة مختلفة ما تلاقيش نسختها.
    const pageKey = new Request(url.origin + url.pathname);
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: "no-store" });
        if (fresh && fresh.ok) {
          // كتابة الكاش منتظرة بـwaitUntil: المتصفح ما يقتلش الـSW قبل ما تخلص.
          event.waitUntil(putTrimmed(PAGES, pageKey, fresh.clone()).catch(() => {}));
          return fresh;
        }
        // رد 5xx وقت عطل سيرفر: النسخة المكاشة لو موجودة، وإلا الرد نفسه.
        if (fresh && fresh.status >= 500) {
          const cached = await (await caches.open(PAGES)).match(pageKey);
          if (cached) return cached;
        }
        return fresh;
      } catch {
        const cached = await (await caches.open(PAGES)).match(pageKey);
        if (cached) return cached;
        // أوفلاين وصفحة مش مكاشة: صفحة صغيرة ثابتة بلغة المسار بدل
        // بياض 503 فارغ — اختصار الهوم سكرين هو سيناريو الـSW نفسه.
        const en = url.pathname.indexOf("/en/") === 0 || url.pathname === "/en";
        const title = en ? "No connection right now" : "مفيش نت دلوقتي";
        const text = en
          ? "Check your connection and try again. Pages you opened before still work offline."
          : "اتأكد من النت وحاول تاني. الصفحات اللي فتحتها قبل كده بتشتغل من غير نت.";
        const btn = en ? "Try again" : "حاول تاني";
        const html = "<!doctype html><html lang=\"" + (en ? "en" : "ar") + "\" dir=\"" + (en ? "ltr" : "rtl") + "\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + title + "</title><style>body{margin:0;min-height:100svh;display:grid;place-items:center;background:#090820;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}h1{font-size:24px;margin:0 0 10px}p{margin:0 0 22px;color:#cfd2ff;line-height:1.7}button{background:#7E8CFF;color:#000;border:0;border-radius:999px;padding:12px 28px;font-size:16px;font-weight:700;cursor:pointer}</style></head><body><main><h1>" + title + "</h1><p>" + text + "</p><button onclick=\"location.reload()\">" + btn + "</button></main></body></html>";
        return new Response(html, { status: 503, statusText: "offline", headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
    })());
    return;
  }

  // ملفات ثابتة (بصمة في الاسم) وصور: كاش الأول، وبعدين الشبكة.
  const cacheable = isVariantImg || url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/brand/") || url.pathname.startsWith("/brand-logos/") || /\.(png|jpg|jpeg|webp|avif|svg|ico|woff2?)$/i.test(url.pathname);
  if (!cacheable) return;
  const cacheName = url.pathname.startsWith("/_next/static/") ? BUILD : FILES;
  event.respondWith((async () => {
    const cached = await (await caches.open(cacheName)).match(req);
    if (cached) {
      // الصور المحلية بلا رقم نسخة في الرابط: استبدال ملف بنفس الاسم لازم
      // يبان للزائر السابق، فبنحدّثها في الخلفية (stale-while-revalidate).
      // مصغّرات التخزين وملفات البصمة ثابتة المحتوى فبتفضل كاش-الأول صِرف.
      // مصغّرات التخزين كمان بتتعاد مراجعتها كل ٢٤ ساعة: استبدال صورة
      // بنفس الاسم (من غير رفع ?v=) كان بيختفي ورا الكاش للأبد.
      const localImg = !url.pathname.startsWith("/_next/static/");
      // خنق إعادة التحقق: مرة كل ٢٤ ساعة لكل ملف (بعمر رد الكاش)، بدل
      // عشرات الطلبات الخلفية مع كل فتح صفحة (continue11).
      const cachedDate = Date.parse(cached.headers.get("date") || "");
      const stale = !Number.isFinite(cachedDate) || Date.now() - cachedDate > 24 * 60 * 60 * 1000;
      if (localImg && stale) {
        event.waitUntil((isVariantImg ? fetch(req.url, { mode: "cors" }) : fetch(req)).then((fresh) => {
          if (fresh && fresh.ok) return putTrimmed(cacheName, req, fresh.clone());
        }).catch(() => {}));
      }
      return cached;
    }
    // طلب صورة التخزين من غير crossOrigin بييجي no-cors ورده opaque
    // (ok=false) فشرط كتابة الكاش عمره ما اتحقق والكاش كان ميتًا:
    // بنطلبها CORS صراحة (التخزين بيرد Access-Control-Allow-Origin).
    const fresh = isVariantImg ? await fetch(req.url, { mode: "cors" }) : await fetch(req);
    if (fresh && fresh.ok) {
      event.waitUntil(putTrimmed(cacheName, req, fresh.clone()).catch(() => {}));
    }
    return fresh;
  })());
});
