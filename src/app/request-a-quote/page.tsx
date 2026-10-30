import type { Metadata } from "next";
import PageHero from "@/components/page-hero";
import QuoteRequestForm from "@/components/quote-request-form";

export const metadata: Metadata = {
  title: "Request a Quote",
  description:
    "Tell Shriha Technologies about your project and prepare an enquiry by email.",
};

export default function RequestAQuotePage() {
  return (
    <main className="page-main">
      <PageHero
        accent="in mind?"
        description="Give us an outline of what you need. We can start the conversation from there."
        eyebrow="Request a quote"
        title="Have a project"
      />
      <section className="section-wrap content-section">
        <div className="quote-layout">
          <div className="quote-copy">
            <p className="eyebrow">A useful first step</p>
            <h2>Tell us what you&apos;re looking to achieve.</h2>
            <p>
              Share the essentials and your email application will prepare a
              message to our team. You can review it before sending. This
              website does not store your enquiry.
            </p>
            <a className="quote-contact" href="mailto:info@shrihatechnologies.com">Prefer email? Contact us directly ↗</a>
          </div>
          <QuoteRequestForm />
        </div>
      </section>
    </main>
  );
}
