import type { MetadataRoute } from "next";
import { env } from "@/lib/env/server";

const indexablePaths = ["/", "/sobre", "/como-funciona", "/transparencia"];

export default function sitemap(): MetadataRoute.Sitemap {
  return indexablePaths.map((path) => ({
    url: new URL(path, env.SITE_URL).href,
  }));
}
