import { playStorySmoke } from "@/components/ui/storybook-play";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { AlertCircle, UsersRound } from "lucide-react";

import { LocationSummary } from "@/features/location/LocationSummary";
import type { LocationResponse } from "@/features/location/location";
import { LeasePlanSummary } from "@/features/leases/components/LeasePlanSummary";
import type { LeaseChargeLine } from "@/features/leases/api";
import { ManagementAuthorityCard } from "@/features/management/ManagementAuthorityCard";
import type { WorkspaceContext } from "@/features/context/api";
import { defaultPreferences } from "@/features/place-settings/api";
import { VisitorPreferencesCard } from "@/features/place-settings/components/VisitorPreferencesCard";
import { PortfolioSummary } from "@/features/organization-workspace/components/PortfolioSummary";
import { OrganizationActivationPanel } from "@/features/organization-workspace/components/OrganizationActivationPanel";
import { OrganizationHeader } from "@/features/organization-workspace/components/OrganizationHeader";
import type { OrganizationActivation } from "@/features/organization-workspace/api";
import { SiteHierarchyCard } from "@/features/organization-onboarding/components/SiteHierarchyCard";
import {
  SectionCard,
  Tabs,
  IconTile,
  NoticeBanner,
} from "@/features/place-workspace/ui";
import { PageHeader } from "@/components/ui/PageHeader";
import { PendingHouseholdsPanel } from "@/features/residential/PendingHouseholdsPanel";
import type { WorkspaceRelationship } from "@/types";

const meta = {
  play: playStorySmoke,
  title: "Features/Organization and Place patterns",
  parameters: { layout: "fullscreen" },
  tags: ["autodocs"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const PortfolioAndFirstValue: Story = {
  name: "Organization · portfolio overview and activation",
  render: () => (
    <div className="w-full max-w-6xl space-y-4">
      <PortfolioSummary
        metrics={{
          totalSites: 8,
          totalPlaces: 342,
          totalMembers: 14,
          activeIntegrations: 3,
        }}
        sitesAvailable
        integrationsAvailable
      />
      <OrganizationActivationPanel activation={activation} />
    </div>
  ),
};

export const OrganizationPageHeader: Story = {
  name: "Organization layout · heading and permission gated action",
  render: () => (
    <div className="w-full max-w-6xl space-y-5">
      <OrganizationHeader
        name="Harbour Group"
        description="A residential and hospitality portfolio operating across Lagos."
        canCreate
        onCreate={() => undefined}
      />
      <OrganizationHeader
        name="Harbour Group · read only"
        description="A viewer can open workspaces but does not have permission to create Sites."
        canCreate={false}
        onCreate={() => undefined}
      />
    </div>
  ),
};

const activation: OrganizationActivation = {
  organization_id: "org-demo",
  organization_slug: "harbour-group",
  completed: 3,
  total: 5,
  next_step: "invite_team",
  milestones: [
    {
      key: "organization_created",
      complete: true,
      count: 1,
      first_at: "2026-09-02T09:00:00Z",
    },
    {
      key: "site_created",
      complete: true,
      count: 8,
      first_at: "2026-09-02T10:00:00Z",
    },
    {
      key: "place_created",
      complete: true,
      count: 342,
      first_at: "2026-09-03T10:00:00Z",
    },
    { key: "team_invited", complete: false, count: 0, first_at: null },
    { key: "operations_started", complete: false, count: 0, first_at: null },
  ],
};

export const OrganizationActivationLoadingAndError: Story = {
  name: "Organization · activation loading and recoverable error",
  render: () => (
    <div className="grid w-full max-w-5xl gap-4 md:grid-cols-2">
      <OrganizationActivationPanel isLoading />
      <OrganizationActivationPanel
        error={new Error("The activation service is temporarily unavailable.")}
        onRetry={() => undefined}
      />
    </div>
  ),
};

export const OrganizationSiteHierarchy: Story = {
  name: "Organization setup · hierarchy context",
  render: () => (
    <div className="w-full max-w-sm">
      <SiteHierarchyCard organizationName="Harbour Group" />
    </div>
  ),
};

const authority = {
  mode: "inherited",
  management_required: false,
  is_administrator: true,
  site_admin_id: "site-admin-demo",
  selected_site: {
    id: "site-child",
    name: "Harbour House",
    slug: "harbour-house",
    use_case: "hospitality",
    parent_site_id: "site-parent",
  },
  authoritative_site: {
    id: "site-parent",
    name: "Lakeside Court",
    slug: "lakeside-court",
    use_case: "mixed_use",
    parent_site_id: null,
  },
  administrators: [
    {
      site_admin_id: "site-admin-demo",
      user_id: "user-demo",
      display_name: "Ada Okafor",
      email: "ada@example.test",
      role: "Site administrator",
    },
  ],
  roles: [
    {
      id: "role-1",
      name: "Site administrator",
      code: "site_admin",
      permissions: ["places.read", "people.read"],
    },
  ],
  effective_permissions: ["places.read", "people.read"],
} satisfies NonNullable<WorkspaceContext["management"]>;

export const ManagementAuthority: Story = {
  name: "Site authority · inherited and local management",
  render: () => (
    <div className="w-full max-w-3xl space-y-4">
      <ManagementAuthorityCard management={authority} />
      <ManagementAuthorityCard
        management={{
          ...authority,
          mode: "local",
          authoritative_site: authority.selected_site,
        }}
      />
    </div>
  ),
};

const location = {
  formatted_address: "1 Marina Road, Lagos Island, Lagos",
  verification_status: "verified",
  source: "manual",
  coordinates: { latitude: 6.4541, longitude: 3.3947 },
} as LocationResponse;

export const LocationVerification: Story = {
  name: "Site location · verified and unverified",
  render: () => (
    <div className="grid w-full max-w-4xl gap-4 md:grid-cols-2">
      <section className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
        <h2 className="text-sm font-semibold">Lakeside Court</h2>
        <LocationSummary location={location} />
      </section>
      <section className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
        <h2 className="text-sm font-semibold">Northstar Plaza</h2>
        <LocationSummary
          location={{
            ...location,
            verification_status: "unverified",
            source: null,
            coordinates: null,
          }}
        />
      </section>
    </div>
  ),
};

const leaseLines: LeaseChargeLine[] = [
  {
    id: "lease-line-1",
    name: "Base rent",
    amount: "2400000",
    currency: "NGN",
    recurrence: "monthly",
    accepted_recurrence: "quarterly",
    first_due_date: "2026-12-15",
    installment_count: 8,
    installment_amount: "300000",
    last_installment_amount: "300000",
    create_definition: true,
    charge_definition_id: null,
    charge_assignment_id: null,
    status: "planned",
    created_at: "2026-12-01T09:00:00Z",
  },
  {
    id: "lease-line-2",
    name: "Estate service charge",
    amount: "360000",
    currency: "NGN",
    recurrence: "quarterly",
    first_due_date: "2026-12-15",
    installment_count: 4,
    installment_amount: "90000",
    last_installment_amount: "90000",
    create_definition: true,
    charge_definition_id: null,
    charge_assignment_id: null,
    status: "planned",
    created_at: "2026-12-01T09:00:00Z",
  },
  {
    id: "lease-line-3",
    name: "Move-in inspection",
    amount: "25000",
    currency: "NGN",
    recurrence: "one_time",
    first_due_date: "2026-12-15",
    create_definition: false,
    charge_definition_id: null,
    charge_assignment_id: null,
    status: "planned",
    created_at: "2026-12-01T09:00:00Z",
  },
];

export const LeaseChargePlan: Story = {
  name: "Lease · planned charges by cadence",
  render: () => (
    <div className="w-full max-w-2xl">
      <LeasePlanSummary lines={leaseLines} currency="NGN" termMonths={24} />
    </div>
  ),
};

function VisitorPreferencesExample() {
  const [preferences, setPreferences] = useState(defaultPreferences());
  return (
    <VisitorPreferencesCard
      preferences={preferences}
      siteName="Lakeside Court"
      onChange={(patch) =>
        setPreferences((current) => ({ ...current, ...patch }))
      }
    />
  );
}

export const PlaceVisitorPreferences: Story = {
  name: "Place settings · resident preferences and Site policy hint",
  render: () => (
    <div className="w-full max-w-3xl">
      <VisitorPreferencesExample />
    </div>
  ),
};

const pendingRelationships = [
  {
    id: "relationship-1",
    created_at: "2026-12-20T09:00:00Z",
    updated_at: "2026-12-20T09:00:00Z",
    party: { display_name: "Zara Bello" },
    place: { name: "Apartment 9A" },
  },
  {
    id: "relationship-2",
    created_at: "2026-12-19T09:00:00Z",
    updated_at: "2026-12-19T09:00:00Z",
    party: { display_name: "Musa Danladi" },
    place: { name: "Suite 12" },
  },
  {
    id: "relationship-3",
    created_at: "2026-12-18T09:00:00Z",
    updated_at: "2026-12-18T09:00:00Z",
    party: { display_name: "Ada Okafor" },
    place: { name: "Apartment 2B" },
  },
  {
    id: "relationship-4",
    created_at: "2026-12-17T09:00:00Z",
    updated_at: "2026-12-17T09:00:00Z",
    party: { display_name: "Tunde Okafor" },
    place: { name: "Apartment 4C" },
  },
  {
    id: "relationship-5",
    created_at: "2026-12-16T09:00:00Z",
    updated_at: "2026-12-16T09:00:00Z",
    party: { display_name: "Ifeoma Nwosu" },
    place: { name: "Garden Flat 1" },
  },
  {
    id: "relationship-6",
    created_at: "2026-12-15T09:00:00Z",
    updated_at: "2026-12-15T09:00:00Z",
    party: { display_name: "Chuka Eze" },
    place: { name: "Garden Flat 2" },
  },
] as WorkspaceRelationship[];

export const PendingHouseholds: Story = {
  name: "Residential · pending household review",
  render: () => (
    <div className="w-full max-w-2xl">
      <PendingHouseholdsPanel
        relationships={pendingRelationships}
        isLoading={false}
        error={null}
        isComplete
        onRetry={() => undefined}
      />
    </div>
  ),
};

export const PendingHouseholdsIncomplete: Story = {
  name: "Residential · pending households from a capped page",
  render: () => (
    <div className="w-full max-w-2xl">
      <PendingHouseholdsPanel
        relationships={pendingRelationships.slice(0, 2)}
        isLoading={false}
        error={null}
        isComplete={false}
        onRetry={() => undefined}
      />
    </div>
  ),
};

export const PlaceWorkspaceLayoutParts: Story = {
  name: "Place workspace · headings, sections, tabs, and notices",
  render: () => (
    <div className="w-full max-w-4xl space-y-4">
      <PageHeader
        eyebrow="Lakeside Court · Apartment 4B"
        title="My place"
        description="Your household details, visitors, charges and service requests."
      />
      <Tabs
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "visitors", label: "Visitors" },
          { value: "documents", label: "Documents" },
        ]}
        label="Place workspace sections"
        value="overview"
        onChange={() => undefined}
      />
      <NoticeBanner icon={AlertCircle} title="Visitor approval is on">
        Site policy requires a household member to approve new visitor requests.
      </NoticeBanner>
      <SectionCard
        title="Household contacts"
        description="People connected to this Place."
      >
        <div className="mb-2 flex items-center gap-3 rounded-lg bg-[var(--vms-surface-subtle)] p-3">
          <IconTile icon={UsersRound} />
          <p className="text-sm font-medium">
            Two household members are connected to this Place.
          </p>
        </div>
        <ul className="divide-y divide-[var(--vms-line)]">
          <li className="py-3 text-sm">Ada Okafor · Primary resident</li>
          <li className="py-3 text-sm">Tunde Okafor · Household member</li>
        </ul>
      </SectionCard>
    </div>
  ),
};
