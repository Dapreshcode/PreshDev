export const TERMS_VERSION = "draft-0.1";
export const TERMS_EFFECTIVE_DATE: string | null = null; // e.g. "1 February 2027" once finalised
export const TERMS_IS_DRAFT = true;

export type TermsSection = { title: string; body: string[] };

const TBC = "[To be completed before launch.]";

export const TERMS_SECTIONS: TermsSection[] = [
  {
    title: "Introduction",
    body: [
      "These terms explain how Presh Dev provides website and software development services. By accepting a quotation, you agree to them.",
      TBC,
    ],
  },
  {
    title: "Services and Project Scope",
    body: [
      "Each project is defined by the quotation you accept, which lists what is included.",
      "Work outside the agreed scope, such as new functionality, additional pages or major structural changes, is discussed and quoted separately.",
    ],
  },
  {
    title: "Project Commencement and Payments",
    body: [
      "Payment follows the plan shown on your quotation: full payment, two installments (50/50), or three installments (50/30/20).",
      "[When work begins and what happens if a payment is late: to be confirmed.]",
    ],
  },
  { title: "Client Responsibilities", body: ["[To be confirmed: supplying content, timely feedback, access to accounts.]"] },
  {
    title: "Review and Revision Policy",
    body: [
      "The standard client review period is 7 calendar days. It may be adjusted for larger projects and is recorded for each project.",
      "Up to two consolidated rounds of revisions are included, limited to the agreed scope.",
      "New functionality, additional pages and major structural changes are quoted separately. Genuine defects, or a failure to deliver agreed functionality, remain Presh Dev's responsibility.",
    ],
  },
  { title: "Final Approval and Project Closure", body: [TBC] },
  { title: "Website Ownership and Intellectual Property", body: [TBC] },
  {
    title: "Hosting and Domain Services",
    body: [
      "Domain and hosting are assessed for each project and listed in the quotation where they apply. One-time and recurring charges are shown separately.",
      "[Renewals and ownership of domain and hosting accounts: to be confirmed.]",
    ],
  },
  {
    title: "Complimentary Website Care",
    body: [
      "Every eligible website development project includes 12 months of complimentary website care and technical support, starting from the agreed launch or handover date.",
      "It covers routine availability checks, technical troubleshooting, routine maintenance within the agreed scope, performance checks, assistance with supported website management features, guidance on the administration dashboard, and reasonable help with routine content management.",
    ],
  },
  {
    title: "Website Care Exclusions",
    body: [
      "Complimentary care does not include: complete redesigns; new features and functionality; additional pages or major structural changes; extensive content creation; third-party subscriptions and licensing fees; domain and hosting renewals unless expressly included; unauthorised modifications or issues with external systems; major recovery or redevelopment beyond the agreed maintenance scope.",
      "Additional work is discussed and quoted separately.",
    ],
  },
  {
    title: "Paid Website Care and Continued Support",
    body: [
      "After the first 12 months you can subscribe to a Presh Dev Website Care plan, request individual maintenance and support services, or manage your own website.",
      "[Plans and pricing: to be confirmed.]",
    ],
  },
  { title: "Website Security and Third-Party Services", body: [TBC] },
  { title: "Confidentiality and Data Protection", body: [TBC] },
  { title: "Project Cancellation and Termination", body: [TBC] },
  { title: "Limitation of Liability", body: [TBC] },
  { title: "Dispute Resolution", body: [TBC] },
  { title: "Changes to These Terms", body: [TBC] },
  { title: "Contact Information", body: ["Presh Dev: hello@preshdev.com"] },
];