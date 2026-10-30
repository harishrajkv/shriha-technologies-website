import PageHero from "@/components/page-hero";

type LegalDraftSection = {
  title: string;
  paragraphs: string[];
};

type LegalDraftPageProps = {
  title: string;
  accent: string;
  description: string;
  sections: LegalDraftSection[];
};

export default function LegalDraftPage({
  title,
  accent,
  description,
  sections,
}: LegalDraftPageProps) {
  return (
    <main className="page-main">
      <PageHero
        accent={accent}
        description={description}
        eyebrow="Legal information — draft for review"
        title={title}
      />
      <section className="section-wrap content-section">
        <aside className="legal-draft-notice" aria-label="Draft notice">
          <strong>WORKING DRAFT — NOT APPROVED FOR RELIANCE</strong>
          <p>
            This outline is for review by Shriha Technologies Ltd and its
            qualified legal and privacy advisers. It is not a final policy or
            legal advice. Confirm every bracketed item and operational detail
            before publication or use.
          </p>
        </aside>
        <div className="legal-section-list">
          {sections.map((section, index) => (
            <article className="service-detail" key={section.title}>
              <span className="service-detail-index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2>{section.title}</h2>
              <div className="legal-section-copy">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
