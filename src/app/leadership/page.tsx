import Link from "next/link";
import PageHero from "@/components/page-hero";
import { createPublicMetadata } from "@/lib/public-metadata";

export const metadata = createPublicMetadata(
  "Leadership",
  "Learn about the leadership approach at Shriha Technologies Ltd.",
);

export default function LeadershipPage() {
  return (
    <main className="page-main">
      <PageHero
        accent="together."
        description="Good technology delivery starts with clear direction, thoughtful collaboration and an understanding of what matters to your organisation."
        eyebrow="Leadership"
        title="Moving forward"
      />
      <section className="section-wrap content-section">
        <div className="leadership-note">
          <p className="eyebrow">Our leadership team</p>
          <h2>Leadership profiles are being prepared for publication.</h2>
          <p>
            We will add approved biographies and professional details here.
            Until then, please contact our team directly with any enquiries
            about Shriha Technologies or our services.
          </p>
          <Link className="text-link" href="/contact">Contact our team <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
    </main>
  );
}
