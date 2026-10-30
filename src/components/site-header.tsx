"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type KeyboardEvent, useRef, useState } from "react";

const links = [
  { href: "/about", label: "About" },
  { href: "/services", label: "Services" },
  { href: "/industries", label: "Industries" },
  { href: "/how-we-work", label: "How we work" },
  { href: "/news-insights", label: "Insights" },
  { href: "/contact", label: "Contact" },
  { href: "/portal/login", label: "Portal" },
];

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const menuToggleRef = useRef<HTMLButtonElement>(null);

  function closeMenu() {
    setMenuOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && menuOpen) {
      closeMenu();
      menuToggleRef.current?.focus();
    }
  }

  return (
    <header className="site-header" onKeyDown={handleKeyDown}>
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="Shriha Technologies home" onClick={closeMenu}>
          <span>SHRIHA<span className="brand-dot">.</span></span>
          <span className="brand-subtitle">TECHNOLOGIES LTD</span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          {links.map((link) => (
            <Link
              aria-current={pathname === link.href ? "page" : undefined}
              href={link.href}
              key={link.href}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <Link className="header-cta" href="/request-a-quote">LET&apos;S TALK <span aria-hidden="true">↗</span></Link>
        <button
          aria-controls="mobile-navigation"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          className="menu-toggle"
          onClick={() => setMenuOpen((open) => !open)}
          ref={menuToggleRef}
          type="button"
        >
          <span />
          <span />
        </button>
      </div>
      <nav
        aria-label="Mobile navigation"
        className="mobile-nav"
        data-open={menuOpen}
        id="mobile-navigation"
      >
        {links.map((link) => (
          <Link
            aria-current={pathname === link.href ? "page" : undefined}
            href={link.href}
            key={link.href}
            onClick={closeMenu}
          >
            {link.label}
          </Link>
        ))}
        <Link className="mobile-quote" href="/request-a-quote" onClick={closeMenu}>Request a quote ↗</Link>
      </nav>
    </header>
  );
}
