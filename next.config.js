/** @type {import('next').NextConfig} */
// Vercel build (server rendered, catalog refreshed every 60s). The old static export for Cloudflare Pages is not used here.
module.exports = {
  reactStrictMode: true,
  trailingSlash: true,
  poweredByHeader: false,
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
    ];
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "X-DNS-Prefetch-Control", value: "off" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
      ],
    }];
  },
};
