import { connection } from "next/server";
import type { MetadataRoute } from "next";
import { createRobotsFile, getPublicSiteOrigin } from "@/lib/public-seo";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const siteOrigin = getPublicSiteOrigin(
    process.env.BETTER_AUTH_URL,
    process.env.NODE_ENV === "production",
  );
  return createRobotsFile(siteOrigin);
}
