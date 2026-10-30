import Link from "next/link";
import PageHero from "@/components/page-hero";
import { createPublicMetadata } from "@/lib/public-metadata";

export const metadata = createPublicMetadata(
  "News and Insights",
  "Practical considerations for technology planning, cloud decisions, and data reporting.",
);

const insights = [
  {
    number: "01",
    category: "PROJECT PLANNING",
    title: "Begin technology work with clear requirements",
    paragraphs: [
      "Describe the outcome a project should support, who needs to be involved, and which systems or processes may be affected.",
      "Separate essential requirements from later improvements. Record assumptions, dependencies, and how the team will review progress before selecting a solution.",
    ],
  },
  {
    number: "02",
    category: "CLOUD AND SECURITY",
    title: "Include information handling in cloud decisions",
    paragraphs: [
      "Before changing where services or data are hosted, identify the information involved, who needs access, and which retention or recovery requirements apply.",
      "Clarify responsibilities between the organisation and its providers. Ask a qualified security or privacy professional to review requirements where appropriate.",
    ],
  },
  {
    number: "03",
    category: "DATA AND REPORTING",
    title: "Design dashboards around a decision",
    paragraphs: [
      "Start with the person who will use a report and the decision it should support. Then identify the source, definition, refresh needs, and owner for each measure.",
      "Showing data without its context can lead to confusion. Document definitions and data-quality limits alongside the visual presentation.",
    ],
  },
];

export default function NewsInsightsPage() {
  return (
    <main className="page-main">
      <PageHero
        accent="for better decisions."
        description="Evergreen considerations for planning technology work, evaluating cloud changes, and making data more useful."
        eyebrow="News and insights"
        title="Practical perspectives"
      />
      <section className="section-wrap content-section">
        <div className="principles-grid">
          {insights.map((insight) => (
            <article className="principle-card insight-card" key={insight.number}>
              <span>{insight.number} / {insight.category}</span>
              <h2>{insight.title}</h2>
              {insight.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </article>
          ))}
        </div>
        <div className="center-action">
          <Link className="button button-primary" href="/contact">
            Discuss a technology question <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
