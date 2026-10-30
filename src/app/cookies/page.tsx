import type { Metadata } from "next";
import LegalDraftPage from "@/components/legal-draft-page";

export const metadata: Metadata = {
  title: "Cookie Notice — Draft",
  description:
    "Working cookie notice outline for review by Shriha Technologies Ltd and its advisers.",
  robots: { index: false, follow: false },
};

const sections = [
  {
    title: "What cookies are",
    paragraphs: [
      "Cookies and similar technologies can store or access information on a device. Confirm which technologies the deployed website actually uses and what each one does before publishing a final notice.",
    ],
  },
  {
    title: "Strictly necessary technologies",
    paragraphs: [
      "Authentication features may use cookies to maintain a sign-in session and protect the service. Confirm the actual cookie names, providers, purpose, duration and security settings against the production configuration.",
      "Explain any other strictly necessary storage and the applicable rules. Do not list development-only settings as production behavior.",
    ],
  },
  {
    title: "Optional analytics or marketing",
    paragraphs: [
      "No analytics or advertising cookies are asserted by this draft. If optional technologies are introduced, identify each provider and purpose, obtain consent where required before activation, and provide a working way to change or withdraw preferences.",
    ],
  },
  {
    title: "Managing preferences",
    paragraphs: [
      "Describe the site's consent and preference controls after they have been implemented and tested. Browser settings may also allow cookies to be blocked or removed, but blocking necessary cookies can prevent sign-in or other features from working.",
    ],
  },
  {
    title: "Review and contact",
    paragraphs: [
      "Confirm the responsible legal entity, privacy contact, effective date and review process. Coordinate this notice with the final privacy notice and any consent-management interface.",
    ],
  },
] satisfies { title: string; paragraphs: string[] }[];

export default function CookiesPage() {
  return (
    <LegalDraftPage
      accent="draft."
      description="A working outline describing what a final cookie notice should cover. This draft is not approved for reliance."
      sections={sections}
      title="Cookie notice"
    />
  );
}
