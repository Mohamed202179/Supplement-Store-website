/** @type {import('next').NextConfig} */
// Vercel build (server rendered, catalog refreshed every 60s). The old static export for Cloudflare Pages is not used here.
module.exports = {
  reactStrictMode: true,
  trailingSlash: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  async redirects() { return [{ source: "/", destination: "/ar/", permanent: false }]; },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
};
