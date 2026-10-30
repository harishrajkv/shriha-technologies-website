import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <Link className="footer-brand" href="/">SHRIHA TECHNOLOGIES LTD.</Link>
        <span>UK Company No. 17532243</span>
        <nav className="footer-links" aria-label="Footer navigation">
          <Link href="/about">About</Link>
          <Link href="/services">Services</Link>
          <Link href="/industries">Industries</Link>
          <Link href="/how-we-work">How we work</Link>
          <Link href="/news-insights">News and insights</Link>
          <Link href="/leadership">Leadership</Link>
          <Link href="/careers">Freelancer opportunities</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/request-a-quote">Request a quote</Link>
          <Link href="/privacy">Privacy (draft)</Link>
          <Link href="/cookies">Cookies (draft)</Link>
          <Link href="/terms">Terms (draft)</Link>
        </nav>
      </div>
    </footer>
  );
}
