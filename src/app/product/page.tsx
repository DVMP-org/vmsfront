import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  DoorOpen,
  WalletCards,
  Wrench,
  ShieldCheck,
  UsersRound,
  Check,
  Layers3,
} from "lucide-react";
import {
  CTA,
  Eyebrow,
  MarketingFrame,
} from "@/components/marketing/MarketingFrame";
import { MarketingPageIllustration } from "@/components/marketing/MarketingPageIllustration";

export const metadata: Metadata = {
  title: "Enfold Product Overview",
  description:
    "See how Enfold software connects organizations, sites, places, people and property operations.",
  alternates: { canonical: "/product/" },
  openGraph: {
    title: "Enfold Product Overview",
    description: "Software for the work behind property operations.",
    url: "/product/",
    type: "website",
  },
};

const modules = [
  [
    Building2,
    "Sites and places",
    "Represent organizations, managed locations and assignable spaces.",
    "/platform/multi-site-management",
  ],
  [
    UsersRound,
    "People and occupancy",
    "Keep occupants and responsible parties connected to the relevant places.",
    "/features/occupancy-management",
  ],
  [
    DoorOpen,
    "Visitor access",
    "Manage authorizations, checkpoint validation and movement records.",
    "/features/visitor-management",
  ],
  [
    WalletCards,
    "Charges and payments",
    "Define charges and assignments; review payment records and balances.",
    "/features/estate-billing",
  ],
  [
    Wrench,
    "Maintenance",
    "Coordinate site requests, assignment and resolution records.",
    "/features/maintenance-management",
  ],
  [
    ShieldCheck,
    "Integrations and branding",
    "Configure supported providers, plugins and organization themes.",
    "/platform/integrations",
  ],
] as const;

export default function ProductPage() {
  return (
    <MarketingFrame>
      <main className="mk-product">
        <section className="mk-product-hero mk-product-hero-grid">
          <div>
            <Eyebrow>Product overview</Eyebrow>
            <h1>Software for the work behind every property.</h1>
            <p className="mk-lead">
              Enfold connects organization, site, place and people records to
              the workflows teams use for access, charges and maintenance.
            </p>
            <div className="mk-hero-actions">
              <CTA>Get started</CTA>
              <CTA href="/contact" secondary>
                Talk to our team
              </CTA>
            </div>
          </div>
          <MarketingPageIllustration
            variant="product-overview"
            title="Enfold property operations overview"
          />
        </section>
        <section className="mk-product-modules">
          <Eyebrow>Core operating workflows</Eyebrow>
          <h2>Bring the everyday work into context.</h2>
          <p className="mk-product-intro">
            Use the workflows that fit the property and the team. Each record
            remains connected to its organization, site or place.
          </p>
          <div>
            {modules.map(([Icon, title, description, href]) => (
              <Link href={href} key={title}>
                <Icon />
                <h3>{title}</h3>
                <p>{description}</p>
                <span>
                  Explore capability <ArrowRight size={14} />
                </span>
              </Link>
            ))}
          </div>
        </section>
        <section className="mk-product-roles">
          <div>
            <Eyebrow>Different responsibilities</Eyebrow>
            <h2>Give each team a workspace that fits its work.</h2>
            <p>
              Organization owners manage the portfolio. Site administrators
              coordinate operations for their location. Occupants and checkpoint
              teams use workflows relevant to their responsibilities.
            </p>
            <Link className="mk-inline-link" href="/use-cases">
              Explore use cases <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="mk-product-role-list">
            <article>
              <Layers3 />
              <span>
                <b>Organization administrators</b>
                <small>Portfolio structure and shared settings</small>
              </span>
              <Check />
            </article>
            <article>
              <Building2 />
              <span>
                <b>Site administrators</b>
                <small>People, places and local operations</small>
              </span>
              <Check />
            </article>
            <article>
              <UsersRound />
              <span>
                <b>Occupants</b>
                <small>Place relationships and permitted actions</small>
              </span>
              <Check />
            </article>
            <article>
              <ShieldCheck />
              <span>
                <b>Checkpoint teams</b>
                <small>Credential checks and passage records</small>
              </span>
              <Check />
            </article>
          </div>
        </section>
        <section className="mk-product-integrations">
          <div>
            <Eyebrow>Extensible where supported</Eyebrow>
            <h2>Configure the services that support your operations.</h2>
            <p>
              Set up supported payment gateway credentials, organization email
              delivery and enabled plugins. Confirm provider support,
              compatibility and terms for your specific setup.
            </p>
            <Link className="mk-inline-link" href="/platform/integrations">
              Explore integrations <ArrowUpRight size={15} />
            </Link>
          </div>
          <MarketingPageIllustration
            variant="integrations"
            title="Supported provider configuration"
          />
        </section>
        <section className="mk-small-cta">
          <h2>Build your operating setup.</h2>
          <p>
            Set up an organization and review the workflows and subscription
            options available for your operation.
          </p>
          <div className="mk-hero-actions">
            <CTA>Get started</CTA>
            <CTA href="/contact" secondary>
              Talk to our team
            </CTA>
          </div>
        </section>
      </main>
    </MarketingFrame>
  );
}
