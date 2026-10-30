import assert from "node:assert/strict";
import test from "node:test";
import { createPublicMetadata } from "../src/lib/public-metadata";

test("public metadata uses page-specific Open Graph and Twitter descriptions", () => {
  const metadata = createPublicMetadata(
    "Services",
    "Explore Shriha Technologies services.",
  );

  assert.equal(metadata.title, "Services");
  assert.equal(metadata.description, "Explore Shriha Technologies services.");
  assert.deepEqual(metadata.openGraph, {
    title: "Services",
    description: "Explore Shriha Technologies services.",
    siteName: "Shriha Technologies Ltd",
    type: "website",
    locale: "en_GB",
  });
  assert.deepEqual(metadata.twitter, {
    card: "summary",
    title: "Services",
    description: "Explore Shriha Technologies services.",
  });
});
