import Link from "next/link";
import PageHero from "@/components/page-hero";
import { createPublicMetadata } from "@/lib/public-metadata";

export const metadata = createPublicMetadata(
  "Contact",
  "Contact Shriha Technologies Ltd to discuss a technology project or service enquiry.",
);

export default function ContactPage() {
  return (
    <main className="page-main">
      <PageHero
        accent="a conversation."
        description="Have a question about our services or a project in mind? Get in touch and tell us what you are working towards."
        eyebrow="Contact"
        title="Let's start"
      />
      <section className="section-wrap content-section">
        <div className="contact-grid">
          <article className="detail-card">
            <span>01 / GENERAL ENQUIRIES</span>
            <h2>Email our team</h2>
            <p>For general enquiries, service questions or an introduction.</p>
            <a href="mailto:info@shrihatechnologies.com">info@shrihatechnologies.com ↗</a>
          </article>
          <article className="detail-card">
            <span>02 / PROJECT ENQUIRIES</span>
            <h2>Tell us about your project</h2>
            <p>Share a few details and we&apos;ll help direct your enquiry.</p>
            <Link href="/request-a-quote">Request a quote ↗</Link>
          </article>
        </div>
      </section>
    </main>
  );
}
