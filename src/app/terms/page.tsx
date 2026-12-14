import type { Metadata } from "next";
import {
  LegalDocument,
  type LegalSection,
} from "@/components/marketing/LegalDocument";

export const metadata: Metadata = {
  title: "Terms of Use | Enfold",
  description:
    "Read the terms for visiting the Enfold website and using its property operations software.",
  alternates: { canonical: "/terms/" },
  openGraph: {
    title: "Terms of Use | Enfold",
    description:
      "The terms that apply when you visit the Enfold website or use its property operations software.",
    url: "/terms/",
    type: "website",
  },
};

const sections: LegalSection[] = [
  {
    id: "acceptance",
    title: "Using Enfold",
    content: (
      <p>
        These terms apply when you visit the Enfold website or use the Enfold
        property operations service. By using the service, you agree to these
        terms. If you use Enfold for an organization, you confirm that you are
        authorized to accept these terms for that organization. Separate
        subscription or order terms may also apply to an organization’s plan.
      </p>
    ),
  },
  {
    id: "accounts",
    title: "Accounts and access",
    content: (
      <p>
        Keep account information accurate, protect your sign-in details and
        notify us if you suspect unauthorized use. Organization and site
        administrators are responsible for assigning appropriate workspace roles
        and permissions. You may use only the workspaces and records you are
        authorized to access, and must follow any instructions provided by the
        organization that invited you.
      </p>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    content: (
      <>
        <p>You must not use Enfold to:</p>
        <ul>
          <li>Break the law or violate another person’s rights.</li>
          <li>
            Access another organization’s data, account or workspace without
            authorization.
          </li>
          <li>
            Disrupt, probe, overload or attempt to bypass the service’s security
            or access controls.
          </li>
          <li>
            Upload malicious code or content you do not have the right to use.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "customer-data",
    title: "Organization content and responsibilities",
    content: (
      <p>
        An organization and its users remain responsible for the records and
        materials they enter, their authority to use them, and the operational
        decisions they make from them. The organization must provide any notices
        and obtain any permissions required for information it adds to Enfold.
        Enfold provides tools for property operations; organizations remain
        responsible for their own policies, approvals and on-site procedures.
      </p>
    ),
  },
  {
    id: "service",
    title: "Service availability and changes",
    content: (
      <p>
        We work to keep Enfold available and improve its features, but the
        service may be temporarily unavailable for maintenance, updates,
        security work or issues outside our control. Features may depend on
        configuration, permissions, supported devices or third-party services.
        We may change or discontinue a feature and will provide notice where
        reasonably practical, especially where a change materially affects
        active use.
      </p>
    ),
  },
  {
    id: "third-parties",
    title: "Third-party services",
    content: (
      <p>
        An organization may connect payment, messaging, access or other
        third-party services. Those providers operate under their own terms and
        privacy notices. Enfold does not control their systems, availability,
        fees or settlement processes. Review the applicable provider terms
        before enabling or using an integration.
      </p>
    ),
  },
  {
    id: "intellectual-property",
    title: "Enfold materials",
    content: (
      <p>
        Enfold and its licensors retain their rights in the service, website,
        software, names and design. Subject to these terms and any applicable
        subscription terms, Enfold gives you a limited, non-exclusive,
        non-transferable right to use the service for its intended property
        operations purposes. These terms do not transfer ownership of
        organization content to Enfold.
      </p>
    ),
  },
  {
    id: "suspension",
    title: "Suspension and ending access",
    content: (
      <p>
        An organization administrator may manage or remove a user’s workspace
        access. We may suspend access when reasonably necessary to protect the
        service, comply with law, address a serious security issue or respond to
        a material breach of these terms. Where practical, we will notify the
        affected account and provide an opportunity to resolve the issue.
      </p>
    ),
  },
  {
    id: "warranties",
    title: "Disclaimers and liability",
    content: (
      <p>
        Enfold is provided subject to applicable law and any separate written
        service or subscription terms. To the extent permitted by law, we do not
        warrant that the service will be uninterrupted or that it will replace
        an organization’s operational judgment, approvals or physical safety
        procedures. Nothing in these terms excludes a right or liability that
        cannot lawfully be excluded or limited.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    content: (
      <p>
        We may revise these terms to reflect changes to Enfold or applicable
        requirements. The date at the top shows the latest revision. Continued
        use after updated terms take effect means you accept them, where that
        approach is permitted by law; we will provide additional notice when
        required.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalDocument
      title="Terms of use"
      introduction="These terms set out the basic rules for visiting the Enfold website and using our property operations service."
      sections={sections}
    />
  );
}
