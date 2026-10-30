import Link from "next/link";
import PageHero from "@/components/page-hero";
import { createPublicMetadata } from "@/lib/public-metadata";

export const metadata = createPublicMetadata(
  "How We Work",
  "Learn about the practical, requirements-led approach Shriha Technologies takes to technology planning and project delivery.",
);

const stages = [
  {
    number: "01",
    title: "Understand",
    description:
      "Discuss your requirements, business context, existing technology, and desired outcomes.",
  },
  {
    number: "02",
    title: "Make it practical",
    description:
      "Connect technology options to clear needs, priorities, and a workable scope.",
  },
  {
    number: "03",
    title: "Deliver together",
    description:
      "Coordinate the agreed work and keep communication aligned with the project.",
  },
  {
    number: "04",
    title: "Review and hand over",
    description:
      "Review the agreed deliverables and provide a clear handover for the next steps.",
  },
];

export default function HowWeWorkPage() {
  return (
    <main className="page-main">
      <PageHero
        accent="with clarity."
        description="A requirements-led approach helps connect technology choices to clear needs and practical delivery."
        eyebrow="How we work"
        title="From first conversation to delivery"
      />
      <section className="section-wrap content-section">
        <div className="section-heading">
          <p className="eyebrow">A practical approach</p>
          <h2>Understand first. Plan clearly. Deliver together.</h2>
        </div>
        <div className="principles-grid">
          {stages.map((stage) => (
            <article className="principle-card" key={stage.number}>
              <span>{stage.number} / DELIVERY</span>
              <h3>{stage.title}</h3>
              <p>{stage.description}</p>
            </article>
          ))}
        </div>
        <div className="center-action">
          <Link className="button button-primary" href="/contact">
            Talk to our team <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
