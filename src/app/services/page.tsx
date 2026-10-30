import Link from "next/link";
import PageHero from "@/components/page-hero";
import { createPublicMetadata } from "@/lib/public-metadata";

export const metadata = createPublicMetadata(
  "Services",
  "Explore IT consulting, software development, cloud solutions, cybersecurity, data and analytics, and managed IT projects.",
);

const services = [
  ["01", "IT consulting", "Technology strategy and expert advisory services to help assess requirements, plan priorities and make informed decisions."],
  ["02", "Software development", "Modern applications designed around your business needs, workflows and project objectives."],
  ["03", "Cloud solutions", "Microsoft 365, Azure and cloud transformation to support connected, adaptable ways of working."],
  ["04", "Cybersecurity", "Security assessments and risk-focused solutions that help organisations consider and address technology risks."],
  ["05", "Data & analytics", "Power BI dashboards, reporting and automation to help turn business information into useful insight."],
  ["06", "Managed IT projects", "End-to-end project delivery and specialist coordination, from initial planning through implementation and handover."],
];

export default function ServicesPage() {
  return (
    <main className="page-main">
      <PageHero
        accent="what's next."
        description="Technology services to support your organisation's goals, from considered planning to coordinated delivery."
        eyebrow="Our services"
        title="Built for"
      />
      <section className="section-wrap content-section">
        <div className="section-heading">
          <p className="eyebrow">Expertise, aligned to your needs</p>
          <h2>Practical support across the technology lifecycle.</h2>
        </div>
        <div className="service-list">
          {services.map(([number, title, description]) => (
            <article className="service-detail" key={number}>
              <span className="service-detail-index">{number}</span>
              <h2>{title}</h2>
              <p>{description}</p>
            </article>
          ))}
        </div>
        <div className="center-action">
          <Link className="button button-primary" href="/request-a-quote">Discuss a project <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
    </main>
  );
}
