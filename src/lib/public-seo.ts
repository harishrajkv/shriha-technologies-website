import type { MetadataRoute } from "next";

const publicPages = [
  { path: "/", changeFrequency: "monthly", priority: 1 },
  { path: "/about", changeFrequency: "monthly", priority: 0.8 },
  { path: "/services", changeFrequency: "monthly", priority: 0.9 },
  { path: "/industries", changeFrequency: "monthly", priority: 0.7 },
  { path: "/how-we-work", changeFrequency: "monthly", priority: 0.7 },
  { path: "/leadership", changeFrequency: "monthly", priority: 0.6 },
  { path: "/contact", changeFrequency: "yearly", priority: 0.7 },
  { path: "/request-a-quote", changeFrequency: "yearly", priority: 0.8 },
  { path: "/careers", changeFrequency: "monthly", priority: 0.6 },
  { path: "/news-insights", changeFrequency: "weekly", priority: 0.7 },
] as const satisfies readonly {
  path: string;
  changeFrequency: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
  priority: number;
}[];

export function getPublicSiteOrigin(value: string | undefined, requireHttps: boolean) {
  if (!value) {
    throw new Error("BETTER_AUTH_URL must be configured to generate public SEO routes.");
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("BETTER_AUTH_URL must be a valid absolute URL.");
  }

  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error("BETTER_AUTH_URL must contain only the canonical site origin.");
  }

  if (requireHttps && url.protocol !== "https:") {
    throw new Error("BETTER_AUTH_URL must use HTTPS in production.");
  }

  return url.origin;
}

export function createPublicSitemap(siteOrigin: string): MetadataRoute.Sitemap {
  return publicPages.map(({ path, ...metadata }) => ({
    url: new URL(path, siteOrigin).toString(),
    ...metadata,
  }));
}

export function createRobotsFile(siteOrigin: string): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/portal"],
    },
    sitemap: new URL("/sitemap.xml", siteOrigin).toString(),
  };
}
