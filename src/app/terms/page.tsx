import type { Metadata } from "next";
import LegalDraftPage from "@/components/legal-draft-page";

export const metadata: Metadata = {
  title: "Website Terms — Draft",
  description:
    "Working website terms outline for review by Shriha Technologies Ltd and its advisers.",
  robots: { index: false, follow: false },
};

const sections = [
  {
    title: "About these draft terms",
    paragraphs: [
      "This outline is not a contract and is not approved for use. Confirm the contracting entity, company details, audience, geographic scope, effective date and how users will be notified before publication.",
    ],
  },
  {
    title: "Website information",
    paragraphs: [
      "Describe the permitted use of the website, the accuracy and update status of its information, and any restrictions on misuse. Avoid presenting general website content as a project proposal, professional advice or service commitment.",
    ],
  },
  {
    title: "Portal accounts",
    paragraphs: [
      "Document account eligibility, accurate registration information, password and session responsibilities, approval or verification conditions, and how account suspension or closure works. Align these terms with the actual authentication and support processes.",
    ],
  },
  {
    title: "Services, quotations and project agreements",
    paragraphs: [
      "State that services, scope, fees, milestones, acceptance, payment, changes and delivery obligations must be set out in a separately approved agreement or quotation. Confirm which document governs if terms conflict; this outline creates no quotation or payment obligation.",
    ],
  },
  {
    title: "Intellectual property and submitted material",
    paragraphs: [
      "Obtain legal advice on ownership, licences, confidentiality, client materials, freelancer contributions and permitted portfolio use. Do not use this draft to assign or waive intellectual-property rights.",
    ],
  },
  {
    title: "Availability, liability and governing law",
    paragraphs: [
      "Have qualified counsel draft and review proportionate service-availability, liability, dispute, governing-law and jurisdiction provisions, including any consumer or mandatory statutory protections. This placeholder does not limit anyone's legal rights.",
    ],
  },
  {
    title: "Contact and updates",
    paragraphs: [
      "Add approved company contact details, an effective date, version history and a clear process for communicating changes. Coordinate these terms with approved privacy, cookie, quotation and project documents.",
    ],
  },
] satisfies { title: string; paragraphs: string[] }[];

export default function TermsPage() {
  return (
    <LegalDraftPage
      accent="draft."
      description="A working structure for website and portal terms, pending company and legal review. It is not a contract."
      sections={sections}
      title="Website terms"
    />
  );
}
