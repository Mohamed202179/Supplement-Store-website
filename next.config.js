/** @type {import('next').NextConfig} */
// Vercel build (server rendered, catalog refreshed every 60s). The old static export for Cloudflare Pages is not used here.
module.exports = {
  reactStrictMode: true,
  trailingSlash: true,
  poweredByHeader: false,
  experimental: { optimizePackageImports: ["lucide-react"] },
  images: { unoptimized: true },
  async redirects() {
    // مسارات متوقعة لأي متجر (/shop وأقسام/منتجات من غير slug) كانت بتقع 404؛
    // بتروح لكل المنتجات بنفس اللغة، والـquery بيعدي زي ما هو (سلوك Next).
    return [
      { source: "/", destination: "/ar/", permanent: false },
      { source: "/shop", destination: "/ar/collections/all/", permanent: false },
      { source: "/:lang(ar|en)/shop", destination: "/:lang/collections/all/", permanent: false },
      { source: "/:lang(ar|en)/collections", destination: "/:lang/collections/all/", permanent: false },
      { source: "/:lang(ar|en)/products", destination: "/:lang/collections/all/", permanent: false },
      // متصفحات وأدوات كتيرة بتطلب /favicon.ico افتراضيًا: بيروح للأيقونة
      // المعلنة بدل صفحة 404 كاملة.
      { source: "/favicon.ico", destination: "/brand/dd-favicon.ico", permanent: false },
      { source: "/apple-touch-icon.png", destination: "/brand/dd-apple-180.png", permanent: false },
      { source: "/icon.png", destination: "/brand/dd-icon-192.png", permanent: false },
      // وجهات نهائية مباشرة بدل سلاسل تحويل خطوتين للروابط القديمة.
      { source: "/products", destination: "/ar/collections/all/", permanent: false },
      { source: "/collections", destination: "/ar/collections/all/", permanent: false },
      { source: "/bundles", destination: "/ar/bundles/", permanent: false },
      // مسارات معروفة بلا بادئة لغة (رابط مكتوب أو خارجي قديم) بتروح
      // لنظيرها العربي بدل 404، زي /shop بالظبط. الـquery بيعدي.
      ...["collections", "products", "bundles", "cart", "checkout", "account", "search", "about", "faq", "contact", "reviews", "admin", "privacy", "shipping", "returns", "terms"]
        .map((p) => ({ source: `/${p}`, destination: `/ar/${p}/`, permanent: false })),
      { source: "/admin/:path+", destination: "/ar/admin/:path+/", permanent: false },
      { source: "/collections/:slug", destination: "/ar/collections/:slug/", permanent: false },
      { source: "/products/:slug", destination: "/ar/products/:slug/", permanent: false },
      { source: "/bundles/:id", destination: "/ar/bundles/:id/", permanent: false },
      // مسارات دخول/تسجيل متوقعة: الدخول والتسجيل جوه صفحة الحساب،
      // فالرابط المكتوب أو القديم يوصلها بدل 404.
      { source: "/login", destination: "/ar/account/", permanent: false },
      { source: "/register", destination: "/ar/account/?signup=1", permanent: false },
      { source: "/signup", destination: "/ar/account/?signup=1", permanent: false },
      { source: "/:lang(ar|en)/login", destination: "/:lang/account/", permanent: false },
      { source: "/:lang(ar|en)/register", destination: "/:lang/account/?signup=1", permanent: false },
      { source: "/:lang(ar|en)/signup", destination: "/:lang/account/?signup=1", permanent: false },
    ];
  },
  async headers() {
    return [
    // صفحات خاصة/حساسة ما تتكاشش على CDN زي السلة والدفع بالظبط، فأي
    // تخصيص مستقبلي في SSR ما يتسربش من كاش عام بصمت.
    ...["account", "search", "admin", "admin/:path*"].map((p) => ({
      source: `/:lang(ar|en)/${p}`,
      headers: [{ key: "Cache-Control", value: "private, no-cache, no-store, max-age=0, must-revalidate" }],
    })),
    // أصول ثابتة محلية (لوجو/كروت أقسام/لوجوهات ماركات): كاش يوم مع
    // إعادة تحقق في الخلفية بدل max-age=0 وإعادة طلب كل زيارة برّه الـSW.
    // مش immutable عشان استبدال ملف بنفس الاسم يبان بعد يوم بالكتير.
    ...["brand", "dd-cards", "brand-logos", "brands"].map((d) => ({
      source: `/${d}/:path*`,
      headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
    })),
    // المانيفست بيتطلب مع كل فتح هوم سكرين: كاش يوم بدل إعادة تحقق كل مرة.
    // وsw.js صراحة no-cache عشان فحص التحديث ما يستناش كاش HTTP وسيط.
    { source: "/manifest.webmanifest", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, must-revalidate" }] },
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "X-DNS-Prefetch-Control", value: "off" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        // CSP: سكربتات/ستايلات الموقع بس (unsafe-inline لازم لهيدريشن Next
        // وستايل المتغيرات)، الصور https عشان صور الأدمن الخارجية، والاتصال
        // بالموقع وSupabase بس. مفيش eval ولا كائنات ولا فورمات خارجية.
        { key: "Content-Security-Policy", value: [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob: https:",
          "font-src 'self' data:",
          "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
          "media-src 'self' data: blob: https:",
          "worker-src 'self'",
          "manifest-src 'self'",
          "frame-src 'self'",
          "frame-ancestors 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join("; ") },
      ],
    }];
  },
};
