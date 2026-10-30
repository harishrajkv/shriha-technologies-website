import { connection } from "next/server";
import type { MetadataRoute } from "next";
import { createPublicSitemap, getPublicSiteOrigin } from "@/lib/public-seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const siteOrigin = getPublicSiteOrigin(
    process.env.BETTER_AUTH_URL,
    process.env.NODE_ENV === "production",
  );
  return createPublicSitemap(siteOrigin);
}
