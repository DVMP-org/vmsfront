import type { Metadata } from "next";
import {
  LegalDocument,
  type LegalSection,
} from "@/components/marketing/LegalDocument";

export const metadata: Metadata = {
  title: "Privacy Notice | Enfold",
  description:
    "Learn how Enfold handles account information and property operations data across its website and software.",
  alternates: { canonical: "/privacy/" },
  openGraph: {
    title: "Privacy Notice | Enfold",
    description:
      "How Enfold handles personal information on its website and property operations platform.",
    url: "/privacy/",
    type: "website",
  },
};

const sections: LegalSection[] = [
  {
    id: "scope",
    title: "Who this notice covers",
    content: (
      <p>
        This notice describes personal information handled through Enfold’s
        public website and property operations service. It applies to people who
        visit the website, create an account, or use a workspace. If an
        organization invites you to a workspace or records information about
        your visit, tenancy, booking, access or service request, that
        organization may also provide a separate notice and determine how that
        information is used.
      </p>
    ),
  },
  {
    id: "roles",
    title: "When an organization manages your information",
    content: (
      <p>
        An organization using Enfold decides which people and property records
        to enter, which workflows to enable, and who can access them. For those
        operational records, the organization is generally responsible for
        deciding the purposes and instructions for processing. Enfold provides
        the software and handles those records to operate the service for that
        organization. For our own account, website, support and service
        administration, Enfold handles information for the purposes described in
        this notice.
      </p>
    ),
  },
  {
    id: "information",
    title: "Information we may handle",
    content: (
      <>
        <p>Depending on how you use the site and service, this can include:</p>
        <ul>
          <li>
            Account and contact details, such as your name and email address.
          </li>
          <li>
            Organization, site, place, role and permission details associated
            with a workspace.
          </li>
          <li>
            Operational records entered by an organization, such as resident,
            guest, visitor, invitation, checkpoint, movement, lease, booking,
            maintenance, document and service request records.
          </li>
          <li>
            Billing and payment records such as amounts, status and provider
            references. Where a configured provider processes a payment, that
            provider handles payment credentials under its own terms.
          </li>
          <li>
            Messages you send to support and basic technical information needed
            to deliver and protect the website and service.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "purposes",
    title: "How information is used",
    content: (
      <p>
        Information is used to provide and maintain accounts and workspaces,
        support property operations configured by an organization, respond to
        enquiries, protect the service, troubleshoot issues, and meet applicable
        legal obligations. An organization may use its operational records to
        manage its own property workflows and communicate with the people
        involved. We do not treat a workspace record as permission to use it for
        unrelated marketing.
      </p>
    ),
  },
  {
    id: "basis",
    title: "Legal grounds and choices",
    content: (
      <p>
        The appropriate legal ground depends on who collected the information
        and why. It may include providing a requested service, complying with a
        legal obligation, a legitimate operational interest, or consent where
        consent is the appropriate basis. The organization that invited you or
        collected your property information can explain its specific purpose and
        legal ground. Where processing relies on consent, you may withdraw it;
        this does not affect processing that already took place lawfully.
      </p>
    ),
  },
  {
    id: "sharing",
    title: "When information is shared",
    content: (
      <p>
        Workspace information is available to people an organization authorizes
        according to its configuration and permissions. Enfold may use service
        providers to host, deliver, secure or support the service, and may
        disclose information when required by law or to protect the service and
        people using it. Configured payment, messaging or access providers may
        receive the information needed for the workflow they perform, under
        their own terms and privacy notices.
      </p>
    ),
  },
  {
    id: "retention",
    title: "How long information is kept",
    content: (
      <p>
        Account and service information is kept for as long as needed to provide
        the service, administer the account, follow the organization’s
        instructions, resolve disputes, protect the service, and meet legal
        recordkeeping requirements. Workspace administrators manage operational
        records in their workspaces. Applicable law or a legitimate need to
        preserve records may require some information to be retained after an
        account or record is closed.
      </p>
    ),
  },
  {
    id: "rights",
    title: "Your privacy rights",
    content: (
      <p>
        Depending on applicable law and the context, you may ask for access to
        your personal information, correction, deletion or restriction, object
        to certain processing, withdraw consent, or request a copy in a portable
        format. If an organization collected the information in its workspace,
        contact that organization first; Enfold will help route a request where
        appropriate. You may also raise a concern with the relevant data
        protection authority, including the Nigeria Data Protection Commission
        where applicable. See the{" "}
        <a href="https://ndpc.gov.ng/" target="_blank" rel="noreferrer">
          Nigeria Data Protection Commission
        </a>
        .
      </p>
    ),
  },
  {
    id: "storage",
    title: "Browser storage and security",
    content: (
      <p>
        The website and service may use browser storage and session technologies
        needed for sign-in, security, workspace preferences and core product
        functions. We use safeguards designed to protect information, but no
        internet service can guarantee absolute security. Keep your sign-in
        details private and tell us if you believe an account has been used
        without permission.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Updates to this notice",
    content: (
      <p>
        We may update this notice as the service or applicable requirements
        change. The date at the top shows when it was last revised. If a change
        materially affects how information is handled, we will use an
        appropriate channel to make the update visible.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalDocument
      title="Privacy notice"
      introduction="This notice explains how Enfold handles personal information when you visit our website or use the property operations service."
      sections={sections}
    />
  );
}
