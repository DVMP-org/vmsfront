import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ArrowUpRight, Building2, CreditCard, UsersRound } from "lucide-react";

import { ActionCard } from "./ActionCard";
import { Badge } from "./Badge";
import { Breadcrumbs } from "./Breadcrumbs";
import { Button } from "./Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./Card";
import { DetailPanel } from "./DetailPanel";
import { MetricCard } from "./MetricCard";
import { PageHeader } from "./PageHeader";
import { PropertyImage } from "./PropertyImage";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Content and navigation/Shared patterns",
  component: PageHeader,
  args: { title: "Page heading" },
  parameters: { layout: "fullscreen" },
  tags: ["autodocs"],
} satisfies Meta<typeof PageHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PageHeading: Story = {
  render: () => (
    <div className="w-full max-w-6xl p-6">
      <PageHeader
        breadcrumbs={
          <Breadcrumbs
            items={[
              { label: "Sites", href: "/admin/sites" },
              { label: "Lakeside Court", href: "/admin/sites/lakeside" },
              { label: "Places" },
            ]}
          />
        }
        eyebrow="Site administration"
        title="Places"
        description="Manage the spaces and records in Lakeside Court."
        metadata={
          <div className="flex flex-wrap gap-2">
            <Badge variant="neutral">48 places</Badge>
            <Badge variant="success">Site active</Badge>
          </div>
        }
        secondaryActions={<Button variant="secondary">Export</Button>}
        primaryAction={<Button>Add a place</Button>}
      />
    </div>
  ),
};

export const CompactBreadcrumbs: Story = {
  render: () => (
    <div className="w-full max-w-6xl space-y-4 p-6">
      <div className="max-w-[320px] rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
          Narrow width · first, ellipsis and current page
        </p>
        <Breadcrumbs
          items={[
            { label: "Overview", href: "/admin" },
            { label: "Harbour Group", href: "/organization" },
            { label: "Lakeside Court", href: "/organization/sites/lakeside" },
            { label: "Places", href: "/admin/places" },
            { label: "Anchor House" },
          ]}
        />
      </div>
      <div className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
          Desktop · full trail
        </p>
        <Breadcrumbs
          items={[
            { label: "Overview", href: "/admin" },
            { label: "Harbour Group", href: "/organization" },
            { label: "Lakeside Court", href: "/organization/sites/lakeside" },
            { label: "Places", href: "/admin/places" },
            { label: "Anchor House" },
          ]}
        />
      </div>
    </div>
  ),
};

export const ActionCards: Story = {
  render: () => (
    <div className="grid w-full max-w-5xl gap-3 p-4 sm:grid-cols-2">
      <ActionCard
        title="Review invitations"
        description="Check pending access before the next visitor arrives."
        eyebrow="Access operations"
        meta="4 pending"
        icon={UsersRound}
        tone="coral"
        href="/admin/access/invitations"
      />
      <ActionCard
        title="Reconcile charges"
        description="Review unpaid balances and recent settlements."
        eyebrow="Finance"
        meta="2 items need attention"
        icon={CreditCard}
        tone="info"
        href="/admin/charges"
      />
    </div>
  ),
};

export const Metrics: Story = {
  render: () => (
    <div className="grid w-full max-w-5xl gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
      <MetricCard
        icon={Building2}
        label="Managed places"
        value="48"
        hint="Places currently assigned to this Site."
      />
      <MetricCard
        icon={UsersRound}
        label="Active residents"
        value="126"
        hint="People with an active Place relationship."
      />
      <MetricCard
        icon={CreditCard}
        label="Open balance"
        value="NGN 245,000"
        hint="Outstanding charges across the Site."
      />
    </div>
  ),
};

export const PropertyMediaFallbacks: Story = {
  render: () => (
    <div className="grid w-full max-w-3xl gap-4 p-5 sm:grid-cols-2">
      <div className="space-y-2">
        <PropertyImage name="Lakeside Court" />
        <p className="text-sm font-medium">Compact register image fallback</p>
      </div>
      <div className="space-y-2">
        <PropertyImage name="Northstar Plaza" wide />
        <p className="text-sm font-medium">Wide property media fallback</p>
      </div>
    </div>
  ),
};

export const DetailPanelPattern: Story = {
  render: () => (
    <div className="grid w-full max-w-5xl gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Card>
        <CardHeader>
          <CardTitle>Place register</CardTitle>
          <CardDescription>
            Select a row to inspect its details.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="rounded-lg border border-[var(--vms-line)] p-3">
            Apartment 4B · Occupied
          </div>
          <div className="rounded-lg border border-[var(--vms-line)] p-3">
            Suite 12 · In review
          </div>
        </CardContent>
      </Card>
      <DetailPanel
        title="Apartment 4B"
        description="Lakeside Court"
        onClose={() => undefined}
      >
        <div className="space-y-4 p-4">
          <div>
            <p className="text-xs text-[var(--vms-ink-muted)]">Relationship</p>
            <p className="mt-1 text-sm font-medium">2 active residents</p>
          </div>
          <div>
            <p className="text-xs text-[var(--vms-ink-muted)]">
              Current balance
            </p>
            <p className="mt-1 text-sm font-medium">NGN 18,500</p>
          </div>
          <Button variant="secondary" className="w-full">
            View place <ArrowUpRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </DetailPanel>
    </div>
  ),
};
