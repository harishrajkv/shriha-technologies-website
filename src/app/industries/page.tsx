import Link from "next/link";
import PageHero from "@/components/page-hero";
import { createPublicMetadata } from "@/lib/public-metadata";

export const metadata = createPublicMetadata(
  "Industries",
  "Explore how Shriha Technologies shapes technology support around each organisation's sector, systems, and requirements.",
);

const considerations = [
  {
    number: "01",
    title: "Operating context",
    description:
      "Understand the teams, workflows, constraints, and responsibilities that shape the work.",
  },
  {
    number: "02",
    title: "Current technology",
    description:
      "Consider existing platforms, dependencies, security needs, and service requirements before proposing changes.",
  },
  {
    number: "03",
    title: "A workable scope",
    description:
      "Connect priorities to clear requirements, delivery responsibilities, and practical next steps.",
  },
];

export default function IndustriesPage() {
  return (
    <main className="page-main">
      <PageHero
        accent="your context."
        description="Technology needs differ between organisations. We begin with your operating context and requirements, rather than assuming one approach fits every sector."
        eyebrow="Industries"
        title="Solutions shaped around"
      />
      <section className="section-wrap content-section">
        <div className="prose-grid">
          <h2>Start with how your organisation works.</h2>
          <div className="prose-copy">
            <p>
              Sector, existing systems, team needs, and project constraints all
              influence which technology options are practical. Shriha
              Technologies provides IT consulting, software development, cloud
              solutions, cybersecurity, data and analytics, and managed IT
              project delivery.
            </p>
            <p>
              We use your requirements to shape the conversation and define an
              appropriate scope for the work.
            </p>
            <Link className="text-link" href="/services">
              Explore our services <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
        <div className="principles-grid">
          {considerations.map((item) => (
            <article className="principle-card" key={item.number}>
              <span>{item.number} / CONTEXT</span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
        <div className="center-action">
          <Link className="button button-primary" href="/request-a-quote">
            Discuss your requirements <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
