/** @type {import('next').NextConfig} */
// Vercel build (server rendered, catalog refreshed every 60s). The old static export for Cloudflare Pages is not used here.
module.exports = { reactStrictMode: true, trailingSlash: true, images: { unoptimized: true }, async redirects() { return [{ source: "/", destination: "/ar/", permanent: false }]; } };
