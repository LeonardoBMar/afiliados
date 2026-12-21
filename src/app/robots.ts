import { env, isDevelopment } from "@/lib/env/server";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  if (isDevelopment) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: new URL("/sitemap.xml", env.SITE_URL).href,
  };
}
