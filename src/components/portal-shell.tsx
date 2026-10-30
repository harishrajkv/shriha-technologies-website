import Link from "next/link";
import { PortalRole } from "@/lib/portal-access";

const roleTitles: Record<PortalRole, string> = {
  client: "Client workspace",
  freelancer: "Freelancer workspace",
  admin: "Admin console",
};

const roleLinks: Record<PortalRole, Array<{ href: string; label: string }>> = {
  client: [
    { href: "/portal/client", label: "Overview" },
    { href: "/portal/profile", label: "Profile" },
  ],
  freelancer: [
    { href: "/portal/freelancer", label: "Overview" },
    { href: "/portal/profile", label: "Profile" },
  ],
  admin: [
    { href: "/portal/admin", label: "Overview" },
    { href: "/portal/admin/audit", label: "Audit log" },
    { href: "/portal/profile", label: "Profile" },
  ],
};

type PortalShellProps = {
  role: PortalRole;
  name: string;
  children: React.ReactNode;
};

export default function PortalShell({ role, name, children }: PortalShellProps) {
  return (
    <main className="portal-main">
      <div className="portal-shell section-wrap">
        <aside className="portal-sidebar">
          <div className="portal-sidebar-heading">
            <span className="portal-kicker">SHRIHA / PORTAL</span>
            <strong>{roleTitles[role]}</strong>
          </div>
          <nav aria-label="Portal navigation" className="portal-side-nav">
            {roleLinks[role].map((link) => (
              <Link href={link.href} key={link.href}>
                <span aria-hidden="true">↗</span> {link.label}
              </Link>
            ))}
            <Link href="/portal/logout">
              <span aria-hidden="true">↗</span> Sign out
            </Link>
          </nav>
          <div className="portal-sidebar-user">
            <span className="portal-user-mark" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
            <span><strong>{name}</strong><small>{role}</small></span>
          </div>
        </aside>
        <section className="portal-content">{children}</section>
      </div>
    </main>
  );
}
