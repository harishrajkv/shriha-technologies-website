import type { Metadata } from "next";
import LegalDraftPage from "@/components/legal-draft-page";

export const metadata: Metadata = {
  title: "Privacy Notice — Draft",
  description:
    "Working privacy notice outline for review by Shriha Technologies Ltd and its advisers.",
  robots: { index: false, follow: false },
};

const sections = [
  {
    title: "Who is responsible",
    paragraphs: [
      "Draft item: confirm the data controller's legal name, registered address, privacy contact details and any applicable ICO registration before publication. The current working assumption is Shriha Technologies Ltd; obtain legal confirmation.",
    ],
  },
  {
    title: "Information this service may handle",
    paragraphs: [
      "Depending on the features you use, this may include account and contact details, organisation and profile information, project and quotation communications, work summaries, support requests, and technical or session data needed to operate and protect the portal.",
      "Confirm the actual data collected by each production feature. Do not submit sensitive personal information unless the company has confirmed a lawful and secure process for it.",
    ],
  },
  {
    title: "Purposes and lawful bases",
    paragraphs: [
      "For each purpose—such as responding to enquiries, administering accounts, delivering agreed services, maintaining security, or meeting legal obligations—the company must identify and document the applicable UK GDPR lawful basis and any additional conditions that apply.",
      "Do not publish this notice until those purposes and lawful bases have been checked against the real business processes.",
    ],
  },
  {
    title: "Sharing and service providers",
    paragraphs: [
      "Identify the processors and other recipients that actually receive personal data, the services they provide, and the safeguards in place. Confirm Microsoft 365, hosting, database, support, analytics and any future storage or business-system providers before naming them.",
    ],
  },
  {
    title: "International transfers and retention",
    paragraphs: [
      "Confirm where each provider stores or accesses data and document any required transfer safeguards. Set and publish retention periods or clear criteria for account, enquiry, project, security and financial records; no retention schedule has been approved in this draft.",
    ],
  },
  {
    title: "Your rights and complaints",
    paragraphs: [
      "Subject to applicable law, individuals may have rights to access, correct, erase, restrict or object to certain processing, and to request data portability. Confirm how requests are handled, identity is verified, and response deadlines are met.",
      "Add the approved privacy contact and accurate information about the right to complain to the UK Information Commissioner's Office.",
    ],
  },
  {
    title: "Security and updates",
    paragraphs: [
      "Describe the safeguards that are actually in place without disclosing details that could weaken security. Confirm the incident-response contact and the process for notifying affected people and regulators where legally required.",
      "Add an approved publication date, review cadence and method for notifying users of material changes.",
    ],
  },
] satisfies { title: string; paragraphs: string[] }[];

export default function PrivacyPage() {
  return (
    <LegalDraftPage
      accent="draft."
      description="A working outline of the information a final privacy notice should explain. This draft is not approved for reliance."
      sections={sections}
      title="Privacy notice"
    />
  );
}
