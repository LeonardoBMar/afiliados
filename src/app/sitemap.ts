import { env, isDevelopment } from "@/lib/env/server";
import type { MetadataRoute } from "next";

const indexablePaths = ["/", "/sobre", "/como-funciona", "/transparencia"];

export default function sitemap(): MetadataRoute.Sitemap {
  if (isDevelopment) return [];
  return indexablePaths.map((path) => ({
    url: new URL(path, env.SITE_URL).href,
  }));
}
