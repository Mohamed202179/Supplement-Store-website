import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: "*",
      allow: "/",
      disallow: ["/ar/admin/", "/en/admin/", "/ar/cart/", "/en/cart/", "/ar/checkout/", "/en/checkout/", "/ar/account/", "/en/account/", "/ar/search/", "/en/search/", "/preview/", "/api/", "/ar/demo/", "/en/demo/"],
    }],
    ...(SITE_URL ? { sitemap: `${SITE_URL}/sitemap.xml` } : {}),
  };
}
