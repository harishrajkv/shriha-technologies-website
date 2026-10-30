import Link from "next/link";
import PageHero from "@/components/page-hero";
import { createPublicMetadata } from "@/lib/public-metadata";

export const metadata = createPublicMetadata(
  "Freelancer Opportunities",
  "Register as a freelancer or subcontractor with Shriha Technologies. Registration is reviewed and does not guarantee an assignment.",
);

export default function CareersPage() {
  return (
    <main className="page-main">
      <PageHero
        accent="working together."
        description="Freelancers and subcontractors can register their interest through the Shriha Technologies portal."
        eyebrow="Careers and opportunities"
        title="Interested in"
      />
      <section className="section-wrap content-section">
        <div className="leadership-note">
          <p className="eyebrow">Freelancer and subcontractor registration</p>
          <h2>Start by creating a freelancer profile.</h2>
          <p>
            Freelancer registrations are subject to review before access to
            assignments. Registering does not guarantee that a project or
            contract is available.
          </p>
          <Link className="button button-primary" href="/portal/register/freelancer">
            Register as a freelancer <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
