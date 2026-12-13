import type { MetadataRoute } from "next";
import { env } from "@/lib/env/server";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: env.SITE_URL }];
}
