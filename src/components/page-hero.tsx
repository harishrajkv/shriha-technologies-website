type PageHeroProps = {
  eyebrow: string;
  title: string;
  accent?: string;
  description: string;
};

export default function PageHero({
  eyebrow,
  title,
  accent,
  description,
}: PageHeroProps) {
  return (
    <section className="page-hero">
      <div className="page-hero-orb" aria-hidden="true" />
      <div className="page-hero-content">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}{accent && <> <span className="gradient-text">{accent}</span></>}</h1>
        <p className="page-hero-description">{description}</p>
      </div>
    </section>
  );
}
