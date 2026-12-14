import type { MetadataRoute } from "next";
import { env, isDevelopment } from "@/lib/env/server";

export default function robots(): MetadataRoute.Robots {
  if (isDevelopment) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: new URL("/sitemap.xml", env.SITE_URL).href,
  };
}
