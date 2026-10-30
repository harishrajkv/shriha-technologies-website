import Link from "next/link";
import PageHero from "@/components/page-hero";
import { createPublicMetadata } from "@/lib/public-metadata";

export const metadata = createPublicMetadata(
  "About Us",
  "Learn about Shriha Technologies Ltd, a UK-based IT consultancy focused on technology solutions and managed project delivery.",
);

const principles = [
  {
    number: "01",
    title: "Understand first",
    description: "Start with your requirements, business context and desired outcomes.",
  },
  {
    number: "02",
    title: "Make it practical",
    description: "Connect technology choices to clear needs and workable plans.",
  },
  {
    number: "03",
    title: "Deliver together",
    description: "Coordinate expertise and keep communication clear throughout delivery.",
  },
];

export default function AboutPage() {
  return (
    <main className="page-main">
      <PageHero
        accent="purpose."
        description="Shriha Technologies Ltd is a UK-based IT consultancy providing technology solutions and managed project delivery."
        eyebrow="About Shriha Technologies"
        title="Technology with"
      />
      <section className="section-wrap content-section">
        <div className="prose-grid">
          <h2>Clarity in the complex. Progress with purpose.</h2>
          <div className="prose-copy">
            <p>
              We work with organisations to make technology projects easier to
              plan and deliver. Our work brings strategic planning, technical
              expertise and specialist resources together around each client&apos;s
              requirements.
            </p>
            <p>
              From IT consulting and software development to cloud solutions,
              data, cybersecurity and managed IT projects, we focus on the
              practical steps that move work forward.
            </p>
            <Link className="text-link" href="/services">Discover our services <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
        <div className="principles-grid">
          {principles.map((principle) => (
            <article className="principle-card" key={principle.number}>
              <span>{principle.number} / APPROACH</span>
              <h3>{principle.title}</h3>
              <p>{principle.description}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
