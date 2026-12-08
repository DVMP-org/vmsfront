import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  DoorOpen,
  WalletCards,
  Wrench,
  ShieldCheck,
  Layers3,
  CreditCard,
  MessagesSquare,
  PlugZap,
  Hotel,
  Store,
  Home,
  Check,
  FileSignature,
  FileCheck2,
  BadgeCheck,
  ClipboardCheck,
} from "lucide-react";
import {
  CTA,
  Eyebrow,
  MarketingFrame,
} from "@/components/marketing/MarketingFrame";
import { HomeOperationsIllustration } from "@/components/marketing/HomeOperationsIllustration";
import { marketingSiteUrl } from "@/components/marketing/seo";

export const metadata: Metadata = {
  title: "Enfold | Property Operations Software in Nigeria",
  description:
    "Property operations software for sites and places, with workflows for occupancy, leases, visitor access, charges, maintenance and hospitality stays.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Enfold | Property operations for every site",
    description:
      "Organize property operations around the sites, places and people teams serve.",
    url: "/",
    siteName: "Enfold",
    type: "website",
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "Enfold property operations platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Enfold | Property operations for every site",
    description:
      "Organize property operations around the sites, places and people teams serve.",
    images: ["/opengraph-image.png"],
  },
};

const useCases = [
  {
    icon: Home,
    name: "Residential",
    line: "Run a more organized estate.",
    detail:
      "Bring places, occupants, visitor access, charges and maintenance into the same operating context.",
    href: "/solutions/residential",
    art: "mk-art-residential",
  },
  {
    icon: Store,
    name: "Commercial",
    line: "Keep spaces and tenants in view.",
    detail:
      "Coordinate business occupants, leases, charges, access and facility work by site.",
    href: "/solutions/commercial",
    art: "mk-art-commercial",
  },
  {
    icon: Hotel,
    name: "Hospitality",
    line: "Coordinate rooms and guest stays.",
    detail:
      "Use supported room, reservation, guest and day-to-day operating workflows.",
    href: "/solutions/hospitality",
    art: "mk-art-hospitality",
  },
  {
    icon: Layers3,
    name: "Mixed-use",
    line: "Manage different uses together.",
    detail:
      "Keep varied spaces, occupants and shared facilities within one organization structure.",
    href: "/solutions/mixed-use",
    art: "mk-art-mixed",
  },
];
const work = [
  {
    icon: DoorOpen,
    title: "Visitor access",
    text: "Keep invitations, checkpoint activity and movement records connected.",
    href: "/features/visitor-management",
  },
  {
    icon: WalletCards,
    title: "Charges and collections",
    text: "Define charges, assign responsibility and follow payments and balances.",
    href: "/features/estate-billing",
  },
  {
    icon: Building2,
    title: "Occupancy records",
    text: "Maintain structured information about the people and businesses in each place.",
    href: "/features/occupancy-management",
  },
  {
    icon: Wrench,
    title: "Maintenance",
    text: "Track requests, assignments and resolution against the relevant site.",
    href: "/features/maintenance-management",
  },
];

function Schema() {
  const site = marketingSiteUrl;
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Enfold",
      url: site,
      logo: `${site}/icon.svg`,
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Enfold",
      url: site,
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "Enfold",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description:
        "Property operations platform for sites and places, with workflows for occupancy, leases, visitor access, charges, maintenance and hospitality stays.",
    },
  ];
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

export default function LandingPage() {
  return (
    <MarketingFrame>
      <main>
        <Schema />
        <section className="mk-hero">
          <div className="mk-hero-copy">
            <Eyebrow>Software for property operations · Nigeria</Eyebrow>
            <h1>Property operations, organized around every site.</h1>
            <p className="mk-lead">
              Enfold connects your organization, sites and places with the
              records teams act on: occupancy, leases, visitor access, charges,
              maintenance and hospitality stays. Each workspace stays scoped to
              its people and operating context.
            </p>
            <div className="mk-hero-actions">
              <CTA>Get started</CTA>
              <CTA href="/product" secondary>
                Explore the platform
              </CTA>
            </div>
            <p className="mk-proof-line">
              <Check size={15} /> For residential, commercial, hospitality and
              mixed-use properties
            </p>
          </div>
          <div className="mk-hero-visual">
            <div className="mk-visual-caption">
              <span className="mk-status-dot" /> Organization structure
            </div>
            <HomeOperationsIllustration />
            <div className="mk-visual-foot">
              <span>One organization</span>
              <ArrowUpRight size={15} />
              <span>Distinct site workspaces</span>
            </div>
          </div>
        </section>
        <section className="mk-section mk-problem">
          <div className="mk-section-heading">
            <div>
              <Eyebrow>Shared operating workflows</Eyebrow>
              <h2>Give teams a clear view of the work at each property.</h2>
            </div>
            <p>
              Keep visitor records, occupancy, charges and maintenance tied to
              the site and place where teams need to act.
            </p>
          </div>
          <div className="mk-work-grid">
            {work.map(({ icon: Icon, title, text, href }, i) => (
              <Link
                className={`mk-work-item mk-work-item-${i + 1}`}
                href={href}
                key={title}
              >
                <span className="mk-icon-box">
                  <Icon size={20} />
                </span>
                <span className="mk-work-index">0{i + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
                <span className="mk-text-link">
                  Explore capability <ArrowUpRight size={15} />
                </span>
              </Link>
            ))}
          </div>
        </section>
        <section className="mk-section mk-solutions">
          <div className="mk-section-heading">
            <div>
              <Eyebrow>Solutions for different property types</Eyebrow>
              <h2>Different properties. Designed around how they operate.</h2>
            </div>
            <p>
              Residential estates, commercial buildings, hospitality properties
              and mixed-use developments have different day-to-day needs.
            </p>
          </div>
          <div className="mk-solution-grid">
            {useCases.map(({ icon: Icon, name, line, detail, href, art }) => (
              <Link href={href} className="mk-solution" key={name}>
                <div className={`mk-solution-art ${art}`} aria-hidden="true">
                  <svg viewBox="0 0 480 190" role="presentation">
                    <path d="M0 158h480" className="mk-scene-ground" />
                    {art === "mk-art-residential" ? (
                      <>
                        <path
                          d="M48 158V91l67-44 67 44v67"
                          className="mk-scene-building"
                        />
                        <path
                          d="M38 94l77-52 77 52"
                          className="mk-scene-detail"
                        />
                        <path
                          d="M71 103h23v23H71zm65 0h23v23h-23z"
                          className="mk-scene-window"
                        />
                        <path
                          d="M101 127h28v31h-28z"
                          className="mk-scene-window"
                        />
                        <path
                          d="M184 158V111l50-25 50 25v47"
                          className="mk-scene-wing"
                        />
                        <path
                          d="M201 119h18v18h-18zm48 0h18v18h-18z"
                          className="mk-scene-window"
                        />
                      </>
                    ) : art === "mk-art-commercial" ? (
                      <>
                        <path
                          d="M55 158V42h157v116"
                          className="mk-scene-building"
                        />
                        <path
                          d="M55 70h157M55 100h157M55 130h157M107 42v116M160 42v116"
                          className="mk-scene-detail"
                        />
                        <path
                          d="M69 50h25v14H69zm53 0h25v14h-25zm53 0h25v14h-25zM69 78h25v14H69zm53 0h25v14h-25zm53 0h25v14h-25zM69 108h25v14H69zm53 0h25v14h-25zm53 0h25v14h-25z"
                          className="mk-scene-window"
                        />
                        <path
                          d="M78 137h110v21H78z"
                          className="mk-scene-wing"
                        />
                      </>
                    ) : art === "mk-art-hospitality" ? (
                      <>
                        <path
                          d="M53 158V57h181v101"
                          className="mk-scene-building"
                        />
                        <path
                          d="M53 80h181M53 111h181"
                          className="mk-scene-detail"
                        />
                        <path
                          d="M70 64h23v12H70zm39 0h23v12h-23zm39 0h23v12h-23zm39 0h23v12h-23zM70 88h23v16H70zm39 0h23v16h-23zm78 0h23v16h-23zM70 119h23v16H70zm117 0h23v16h-23z"
                          className="mk-scene-window"
                        />
                        <path
                          d="M135 113h37v45h-37z"
                          className="mk-scene-wing"
                        />
                        <path d="M127 112h53" className="mk-scene-detail" />
                      </>
                    ) : (
                      <>
                        <path
                          d="M47 158V95h67v63"
                          className="mk-scene-building"
                        />
                        <path d="M47 107h67" className="mk-scene-detail" />
                        <path
                          d="M59 118h16v17H59zm29 0h16v17H88z"
                          className="mk-scene-window"
                        />
                        <path
                          d="M129 158V48h91v110"
                          className="mk-scene-wing"
                        />
                        <path
                          d="M129 78h91M129 108h91M129 138h91M174 48v110"
                          className="mk-scene-detail"
                        />
                        <path
                          d="M140 56h23v14h-23zm45 0h23v14h-23zm-45 30h23v14h-23zm45 0h23v14h-23zm-45 30h23v14h-23zm45 0h23v14h-23z"
                          className="mk-scene-window"
                        />
                        <path
                          d="M222 158V88h78v70"
                          className="mk-scene-building"
                        />
                        <path
                          d="M234 101h18v18h-18zm36 0h18v18h-18zm-36 31h18v18h-18zm36 0h18v18h-18z"
                          className="mk-scene-window"
                        />
                      </>
                    )}
                    <rect
                      x="332"
                      y="42"
                      width="104"
                      height="44"
                      rx="9"
                      className="mk-scene-card"
                    />
                    <circle cx="352" cy="64" r="7" className="mk-scene-dot" />
                    <path d="M368 59h49m-49 10h35" className="mk-scene-line" />
                    <rect
                      x="307"
                      y="101"
                      width="129"
                      height="43"
                      rx="9"
                      className="mk-scene-card"
                    />
                    <path d="M323 117h73m-73 12h48" className="mk-scene-line" />
                    <Icon x={410} y={115} size={17} className="mk-scene-icon" />
                  </svg>
                </div>
                <div className="mk-solution-copy">
                  <span>{name}</span>
                  <ArrowUpRight size={16} />
                  <h3>{line}</h3>
                  <p>{detail}</p>
                </div>
              </Link>
            ))}
          </div>
          <Link className="mk-inline-link" href="/use-cases">
            Find your operating context <ArrowUpRight size={16} />
          </Link>
        </section>
        <section className="mk-workflow-section mk-lease-section">
          <div>
            <Eyebrow>Lease offers and agreements</Eyebrow>
            <h2>Move from a leaseable place to an active agreement.</h2>
            <p>
              For residential, commercial and mixed-use properties, keep the
              offer, agreement documents and activation steps connected to the
              place and its incoming tenant.
            </p>
            <Link className="mk-inline-link" href="/features">
              Explore property workflows <ArrowUpRight size={16} />
            </Link>
          </div>
          <div className="mk-workflow-steps" aria-label="Lease offer workflow">
            <article>
              <span>01 · Prepare</span>
              <FileSignature aria-hidden="true" />
              <h3>Set the place terms</h3>
              <p>
                Define rent cadence, term and deposit for a leaseable place.
              </p>
            </article>
            <article>
              <span>02 · Agree</span>
              <FileCheck2 aria-hidden="true" />
              <h3>Share the documents</h3>
              <p>
                Send the offer with linked documents and record required
                acknowledgements.
              </p>
            </article>
            <article>
              <span>03 · Activate</span>
              <BadgeCheck aria-hidden="true" />
              <h3>Start the lease</h3>
              <p>
                Review acceptance and activate according to the Site’s payment
                policy.
              </p>
            </article>
          </div>
        </section>
        <section className="mk-section mk-operations-section">
          <div className="mk-section-heading">
            <div>
              <Eyebrow>Requests and property care</Eyebrow>
              <h2>Keep incoming requests connected to the work that follows.</h2>
            </div>
            <p>
              Shared maintenance workflows cover every property domain.
              Hospitality adds a guest service flow for stay-related requests.
            </p>
          </div>
          <div className="mk-operations-list">
            <article>
              <span className="mk-icon-box">
                <Wrench size={20} />
              </span>
              <div>
                <p className="mk-work-index">Across property domains</p>
                <h3>Maintenance with a clear owner</h3>
                <p>
                  Record maintenance against the relevant Site or Place, then
                  assign the work and follow its schedule and resolution.
                </p>
              </div>
              <Link href="/features/maintenance-management" aria-label="Explore maintenance management">
                <ArrowUpRight size={18} />
              </Link>
            </article>
            <article>
              <span className="mk-icon-box">
                <ClipboardCheck size={20} />
              </span>
              <div>
                <p className="mk-work-index">Hospitality stays</p>
                <h3>Guest service requests with approval</h3>
                <p>
                  Let guests request a service from their stay dashboard and
                  review any related charge before it reaches the folio.
                </p>
              </div>
              <Link href="/solutions/hospitality" aria-label="Explore hospitality operations">
                <ArrowUpRight size={18} />
              </Link>
            </article>
          </div>
        </section>
        <section className="mk-extensible">
          <div className="mk-section mk-extensible-inner">
            <div>
              <Eyebrow>Your sites. Your systems. Your providers.</Eyebrow>
              <h2>Your operations evolve. Your software should too.</h2>
              <p>
                Use the organization and site structure as a foundation, then
                configure supported payment, email, integration and plugin
                capabilities for the work your teams do.
              </p>
              <CTA href="/platform/integrations" secondary>
                Explore integrations
              </CTA>
            </div>
            <div
              className="mk-connection-graphic"
              aria-label="Enfold connected to payment, communication, access and plugin capabilities"
            >
              <div className="mk-connection-center">
                <Layers3 size={24} />
                <b>Enfold</b>
                <small>Organization</small>
              </div>
              <div className="mk-connection-node mk-node-pay">
                <CreditCard />
                <span>Payments</span>
              </div>
              <div className="mk-connection-node mk-node-msg">
                <MessagesSquare />
                <span>Communication</span>
              </div>
              <div className="mk-connection-node mk-node-access">
                <ShieldCheck />
                <span>Access systems</span>
              </div>
              <div className="mk-connection-node mk-node-plugin">
                <PlugZap />
                <span>Plugins</span>
              </div>
              <svg
                viewBox="0 0 460 340"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M230 170 L90 65 M230 170 L370 65 M230 170 L90 275 M230 170 L370 275" />
              </svg>
            </div>
          </div>
        </section>
        <section className="mk-final-cta">
          <Eyebrow>Start with the organization you run</Eyebrow>
          <h2>Give every property team the context to act.</h2>
          <p>
            Start with your organization and bring site operations into one
            connected workspace.
          </p>
          <div>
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
