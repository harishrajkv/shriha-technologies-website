import Link from "next/link";
import { createPublicMetadata } from "@/lib/public-metadata";

export const metadata = createPublicMetadata(
  "Shriha Technologies | Engineering Digital Possibilities",
  "IT consulting, digital transformation and managed technology solutions from Shriha Technologies Ltd.",
);

const services = [
  {
    number: "01",
    icon: "◈",
    title: "IT consulting",
    description:
      "Technology strategy and expert advisory shaped around your business requirements.",
  },
  {
    number: "02",
    icon: "⬡",
    title: "Software development",
    description:
      "Modern applications designed to support the way your organisation works.",
  },
  {
    number: "03",
    icon: "☁",
    title: "Cloud solutions",
    description:
      "Microsoft 365, Azure and cloud transformation for connected teams.",
  },
  {
    number: "04",
    icon: "◎",
    title: "Cybersecurity",
    description:
      "Security assessments and practical, risk-focused technology solutions.",
  },
  {
    number: "05",
    icon: "▦",
    title: "Data & analytics",
    description:
      "Power BI dashboards, reporting and automation to make information useful.",
  },
  {
    number: "06",
    icon: "◇",
    title: "Managed IT projects",
    description:
      "End-to-end project delivery and specialist coordination, from planning to handover.",
  },
];

const process = [
  {
    title: "Discover",
    description: "Understand your requirements, priorities and objectives.",
  },
  {
    title: "Plan",
    description: "Define a considered scope, resources and delivery approach.",
  },
  {
    title: "Deliver",
    description: "Coordinate implementation, quality assurance and handover.",
  },
  {
    title: "Support",
    description: "Provide assistance and identify opportunities to improve.",
  },
];

export default function Home() {
  return (
    <main>
      <section className="hero section-wrap">
        <div className="hero-copy">
          <p className="eyebrow"><span className="status-dot" /> Technology, made purposeful</p>
          <h1>
            Engineering
            <br />
            <span className="gradient-text">digital</span> possibilities.
          </h1>
          <p className="hero-description">
            IT consulting, digital transformation and managed technology
            solutions. From your first idea to final delivery, we help
            businesses turn complexity into opportunity.
          </p>
          <div className="button-row">
            <Link className="button button-primary" href="/services">
              Explore our services <span aria-hidden="true">↗</span>
            </Link>
            <Link className="button button-secondary" href="/request-a-quote">
              Request a quote
            </Link>
          </div>
          <div className="hero-note">
            <span className="hero-note-line" />
            <span>Independent thinking. Thoughtful delivery.</span>
          </div>
        </div>

        <div className="hero-art" aria-label="Abstract 3D Shriha Technologies emblem">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="orbit orbit-three" />
          <div className="hero-sphere">
            <div className="sphere-latitude" />
            <div className="sphere-longitude" />
            <div className="sphere-glow" />
            <div className="sphere-mark">S<span>.</span></div>
            <span className="sphere-caption">SHRIHA TECHNOLOGIES</span>
          </div>
          <div className="orbit-label orbit-label-top">
            <span className="label-icon">◈</span>
            <span><strong>Connected</strong><small>Cloud &amp; infrastructure</small></span>
          </div>
          <div className="orbit-label orbit-label-bottom">
            <span className="label-icon">⌘</span>
            <span><strong>Considered</strong><small>Digital transformation</small></span>
          </div>
          <span className="hero-coordinate">51°30&apos;N&nbsp; 00°07&apos;W</span>
        </div>
      </section>

      <section className="trust-strip" aria-label="Areas of expertise">
        <div className="trust-strip-inner">
          <span>Technology strategy</span>
          <i />
          <span>Digital delivery</span>
          <i />
          <span>Cloud solutions</span>
          <i />
          <span>Project coordination</span>
        </div>
      </section>

      <section className="section-wrap section-block" id="about">
        <div className="section-heading split-heading">
          <div>
            <p className="eyebrow">01 / Who we are</p>
            <h2>Your technology partner from <span className="gradient-text">concept to completion.</span></h2>
          </div>
          <div className="section-aside">
            <p>
              Shriha Technologies Ltd is a UK-based IT consultancy providing
              technology solutions and managed project delivery. We bring
              strategic planning and technical expertise together to help
              organisations move their digital projects forward.
            </p>
            <Link className="text-link" href="/about">More about Shriha <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
        <div className="about-visual">
          <div className="about-visual-grid" />
          <div className="about-visual-copy">
            <span className="about-visual-index">SHRIHA / 001</span>
            <p>Clarity in the complex.<br /><span>Progress with purpose.</span></p>
          </div>
          <div className="about-visual-orb" aria-hidden="true"><span>S</span></div>
          <span className="about-visual-caption">Technology shaped around your next step.</span>
        </div>
      </section>

      <section className="section-block section-tint" id="services">
        <div className="section-wrap">
          <div className="section-heading">
            <p className="eyebrow">02 / What we do</p>
            <h2>Solutions built for <span className="gradient-text">what&apos;s next.</span></h2>
            <p className="section-lead">
              Comprehensive technology services tailored to your business goals.
            </p>
          </div>
          <div className="service-grid">
            {services.map((service) => (
              <article className="service-card" key={service.number}>
                <div className="service-card-top">
                  <span className="service-icon" aria-hidden="true">{service.icon}</span>
                  <span className="service-number">{service.number}</span>
                </div>
                <h3>{service.title}</h3>
                <p>{service.description}</p>
                <Link
                  className="card-link"
                  href="/services"
                  aria-label={`Learn about ${service.title}`}
                >
                  <span aria-hidden="true">↗</span>
                </Link>
              </article>
            ))}
          </div>
          <div className="center-action">
            <Link className="text-link" href="/services">Explore all services <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </section>

      <section className="section-wrap section-block" id="approach">
        <div className="section-heading">
          <p className="eyebrow">03 / How we work</p>
          <h2>One partner. <span className="gradient-text">Complete delivery.</span></h2>
          <p className="section-lead">
            A clear, collaborative approach that keeps your priorities in focus.
          </p>
        </div>
        <div className="process-grid">
          {process.map((step, index) => (
            <article className="process-step" key={step.title}>
              <span className="process-index">0{index + 1} <i /> 04</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="closing-cta">
        <div className="closing-cta-orb" aria-hidden="true" />
        <div className="section-wrap closing-cta-content">
          <p className="eyebrow">Have a project in mind?</p>
          <h2>Let&apos;s build <span className="gradient-text">what&apos;s next.</span></h2>
          <p>Tell us what you&apos;re working towards. We&apos;ll start with a conversation.</p>
          <Link className="button button-primary" href="/request-a-quote">
            Start a conversation <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
