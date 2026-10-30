import assert from "node:assert/strict";
import test from "node:test";
import {
  createPublicSitemap,
  createRobotsFile,
  getPublicSiteOrigin,
} from "../src/lib/public-seo";

test("public SEO origin requires a canonical absolute origin", () => {
  assert.equal(getPublicSiteOrigin("https://www.example.test", true), "https://www.example.test");
  assert.equal(getPublicSiteOrigin("http://localhost:3100", false), "http://localhost:3100");
  assert.throws(() => getPublicSiteOrigin(undefined, false), /must be configured/);
  assert.throws(() => getPublicSiteOrigin("not a URL", false), /valid absolute URL/);
  assert.throws(() => getPublicSiteOrigin("https://user:pass@example.test", false), /canonical site origin/);
  assert.throws(() => getPublicSiteOrigin("https://example.test/path", false), /canonical site origin/);
  assert.throws(() => getPublicSiteOrigin("http://example.test", true), /must use HTTPS/);
});

test("sitemap contains only indexable public pages with absolute URLs", () => {
  const sitemap = createPublicSitemap("https://www.example.test");
  const urls = sitemap.map(({ url }) => url);

  assert.deepEqual(urls, [
    "https://www.example.test/",
    "https://www.example.test/about",
    "https://www.example.test/services",
    "https://www.example.test/industries",
    "https://www.example.test/how-we-work",
    "https://www.example.test/leadership",
    "https://www.example.test/contact",
    "https://www.example.test/request-a-quote",
    "https://www.example.test/careers",
    "https://www.example.test/news-insights",
  ]);
  assert.ok(
    sitemap.every(
      ({ priority }) =>
        typeof priority === "number" && priority >= 0 && priority <= 1,
    ),
  );
  assert.ok(sitemap.every(({ changeFrequency }) => changeFrequency));
});

test("robots allows public pages and excludes private route families", () => {
  assert.deepEqual(createRobotsFile("https://www.example.test"), {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/portal"],
    },
    sitemap: "https://www.example.test/sitemap.xml",
  });
});
