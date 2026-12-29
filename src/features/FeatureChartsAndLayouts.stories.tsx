import { playStorySmoke } from "@/components/ui/storybook-play";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { FinancialAreaChart } from "@/components/ui/FinancialAreaChart";
import { FinancialBarChart } from "@/components/ui/FinancialBarChart";
import { ChargesActivityChart } from "@/features/charges/my-charges/ChargesActivityChart";
import {
  ALL_CHARGE_SERIES_KEYS,
  type ChargeSeriesKey,
} from "@/features/charges/my-charges/chart";
import { AnalyticsTrendGrid } from "@/features/analytics/AnalyticsTrendGrid";
import type {
  AnalyticsQuery,
  AnalyticsSeriesKey,
} from "@/features/analytics/lib";
import { OperationsPulsePanel } from "@/features/dashboard/OperationsPulsePanel";
import { OrganizationPortfolioPulse } from "@/features/organization-workspace/components/OrganizationPortfolioPulse";
import type { OrganizationSiteSummary } from "@/features/organization-workspace/api";
import { HotelArrivalsPanel } from "@/features/hospitality/HotelArrivalsPanel";
import { RoomOperationsAnalytics } from "@/features/hospitality/RoomOperationsAnalytics";
import { RoomReadinessPanel } from "@/features/hospitality/RoomReadinessPanel";
import type { HospitalityRoom, Stay } from "@/features/hospitality/contracts";
import { WalletActivityChart } from "@/features/wallet/WalletActivityChart";
import { ALL_SERIES_KEYS, type WalletSeriesKey } from "@/features/wallet/chart";
import { HospitalityMetricStrip } from "@/features/hospitality/HospitalityMetricStrip";
import { AttentionItemRow } from "@/features/attention/AttentionItemRow";
import type {
  AnalyticsAnomalyPoint,
  AnalyticsForecastPoint,
  AnalyticsObservedPoint,
  AnalyticsSummary,
} from "@/types";
import type { PlaceCharge } from "@/features/place-workspace/api";

const meta = {
  play: playStorySmoke,
  title: "Features/Charts and operational layouts",
  parameters: { layout: "fullscreen" },
  tags: ["autodocs"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const monthlyChargeRows: PlaceCharge[] = [
  {
    id: "chg-101",
    title: "Estate service charge",
    due_date: "2026-07-10T00:00:00Z",
    amount: "150000",
    balance: "0",
    currency: "NGN",
    status: "scheduled",
    can_pay: true,
  },
  {
    id: "chg-102",
    title: "Estate service charge",
    due_date: "2026-08-10T00:00:00Z",
    amount: "162000",
    balance: "24000",
    currency: "NGN",
    status: "scheduled",
    can_pay: true,
  },
  {
    id: "chg-103",
    title: "Estate service charge",
    due_date: "2026-09-10T00:00:00Z",
    amount: "162000",
    balance: "72000",
    currency: "NGN",
    status: "scheduled",
    can_pay: true,
  },
  {
    id: "chg-104",
    title: "Estate service charge",
    due_date: "2026-10-10T00:00:00Z",
    amount: "168000",
    balance: "36000",
    currency: "NGN",
    status: "scheduled",
    can_pay: true,
  },
  {
    id: "chg-105",
    title: "Estate service charge",
    due_date: "2026-11-10T00:00:00Z",
    amount: "168000",
    balance: "0",
    currency: "NGN",
    status: "scheduled",
    can_pay: true,
  },
  {
    id: "chg-106",
    title: "Estate service charge",
    due_date: "2026-12-10T00:00:00Z",
    amount: "174000",
    balance: "96000",
    currency: "NGN",
    status: "scheduled",
    can_pay: true,
  },
];

function ChargeActivityExample() {
  const [visible, setVisible] = useState<Set<ChargeSeriesKey>>(
    new Set(ALL_CHARGE_SERIES_KEYS),
  );
  const toggle = (series: ChargeSeriesKey) =>
    setVisible((current) => {
      const next = new Set(current);
      if (next.has(series)) next.delete(series);
      else next.add(series);
      return next;
    });

  return (
    <ChargesActivityChart
      items={monthlyChargeRows}
      visible={visible}
      onToggle={toggle}
      title="Collection health · Lakeside Court"
      description="Compare billed charges, collected payments, and the remaining balance by month. Select a month or toggle a series to inspect it."
    />
  );
}

export const FinancialAlertChart: Story = {
  name: "Financial alert chart · billed, paid, outstanding",
  render: () => (
    <div className="w-full max-w-5xl space-y-4">
      <FinancialAreaChart
        title="Outstanding balance trend"
        description="The remaining unpaid amount has risen for two months. Each point represents the balance on charges due in that month."
        primaryLabel="Outstanding"
        secondaryLabel="Collected"
        points={[
          { label: "Jul", currency: "NGN", primary: 0, secondary: 150000 },
          { label: "Aug", currency: "NGN", primary: 24000, secondary: 138000 },
          { label: "Sep", currency: "NGN", primary: 72000, secondary: 90000 },
          { label: "Oct", currency: "NGN", primary: 36000, secondary: 132000 },
          { label: "Nov", currency: "NGN", primary: 0, secondary: 168000 },
          { label: "Dec", currency: "NGN", primary: 96000, secondary: 78000 },
        ]}
      />
      <ChargeActivityExample />
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "A financial alert pairs the shared financial area chart with the charge activity chart. These are display summaries from fictional charge records; use status and copy alongside the chart so risk is not communicated by colour alone.",
      },
    },
  },
};

export const FinancialComparisons: Story = {
  name: "Financial comparison bars",
  render: () => (
    <div className="w-full max-w-4xl space-y-4">
      <FinancialBarChart
        title="Billed and collected by Site"
        description="A text-backed horizontal comparison for the six highest-volume Sites."
        primaryLabel="Billed"
        secondaryLabel="Collected"
        points={[
          {
            label: "Lakeside Court",
            currency: "NGN",
            primary: 1740000,
            secondary: 1510000,
          },
          {
            label: "Northstar Plaza",
            currency: "NGN",
            primary: 1280000,
            secondary: 1170000,
          },
          {
            label: "Harbour House",
            currency: "NGN",
            primary: 940000,
            secondary: 620000,
          },
          {
            label: "Garden Mews",
            currency: "NGN",
            primary: 610000,
            secondary: 572000,
          },
        ]}
      />
    </div>
  ),
};

export const ChargeActivity: Story = {
  name: "Charges · activity and collections",
  render: () => (
    <div className="w-full max-w-5xl">
      <ChargeActivityExample />
    </div>
  ),
};

const walletDays = [
  {
    date: "2026-12-08",
    opening_minor: 300000,
    closing_minor: 500000,
    credits_minor: 200000,
    debits_minor: 0,
    categories: [
      {
        kind: "funding" as const,
        credits_minor: 200000,
        debits_minor: 0,
        transaction_count: 1,
      },
    ],
  },
  {
    date: "2026-12-09",
    opening_minor: 500000,
    closing_minor: 380000,
    credits_minor: 0,
    debits_minor: 120000,
    categories: [
      {
        kind: "settlement" as const,
        credits_minor: 0,
        debits_minor: 120000,
        transaction_count: 1,
      },
    ],
  },
  {
    date: "2026-12-10",
    opening_minor: 380000,
    closing_minor: 455000,
    credits_minor: 125000,
    debits_minor: 50000,
    categories: [
      {
        kind: "funding" as const,
        credits_minor: 125000,
        debits_minor: 0,
        transaction_count: 1,
      },
      {
        kind: "settlement" as const,
        credits_minor: 0,
        debits_minor: 50000,
        transaction_count: 1,
      },
    ],
  },
  {
    date: "2026-12-11",
    opening_minor: 455000,
    closing_minor: 405000,
    credits_minor: 0,
    debits_minor: 50000,
    categories: [
      {
        kind: "settlement" as const,
        credits_minor: 0,
        debits_minor: 50000,
        transaction_count: 1,
      },
    ],
  },
] satisfies Parameters<typeof WalletActivityChart>[0]["points"];

function WalletTrendExample() {
  const [visible, setVisible] = useState<Set<WalletSeriesKey>>(
    new Set(ALL_SERIES_KEYS),
  );
  const toggle = (series: WalletSeriesKey) =>
    setVisible((current) => {
      const next = new Set(current);
      if (next.has(series)) next.delete(series);
      else next.add(series);
      return next;
    });
  return (
    <WalletActivityChart
      points={walletDays}
      visible={visible}
      onToggle={toggle}
      currency="NGN"
    />
  );
}

export const WalletActivity: Story = {
  name: "Wallet · balance and journal movement",
  render: () => (
    <div className="w-full max-w-6xl">
      <WalletTrendExample />
    </div>
  ),
};

const siteAnalytics: AnalyticsSummary = {
  total_places: 48,
  total_parties: 126,
  total_relationships: 91,
  total_active_relationships: 88,
  total_visit_authorizations: 19,
  total_visit_guests: 32,
  total_visit_sessions: 27,
  total_checkpoint_events: 240,
  total_checkpoint_events_allowed: 228,
  total_checkpoint_events_denied: 12,
  total_active_presences: 4,
  total_admins: 3,
  total_roles: 5,
  time_series: {
    places: [
      { date: "2026-12-08T00:00:00", count: 2 },
      { date: "2026-12-09T00:00:00", count: 1 },
      { date: "2026-12-10T00:00:00", count: 3 },
      { date: "2026-12-11T00:00:00", count: 2 },
    ],
    parties: [
      { date: "2026-12-08T00:00:00", count: 4 },
      { date: "2026-12-09T00:00:00", count: 3 },
      { date: "2026-12-10T00:00:00", count: 5 },
      { date: "2026-12-11T00:00:00", count: 2 },
    ],
    relationships: [
      { date: "2026-12-08T00:00:00", count: 3 },
      { date: "2026-12-09T00:00:00", count: 1 },
      { date: "2026-12-10T00:00:00", count: 2 },
      { date: "2026-12-11T00:00:00", count: 3 },
    ],
    visit_authorizations: [
      { date: "2026-12-08T00:00:00", count: 2 },
      { date: "2026-12-09T00:00:00", count: 3 },
      { date: "2026-12-10T00:00:00", count: 4 },
      { date: "2026-12-11T00:00:00", count: 2 },
    ],
    visit_guests: [
      { date: "2026-12-08T00:00:00", count: 4 },
      { date: "2026-12-09T00:00:00", count: 1 },
      { date: "2026-12-10T00:00:00", count: 5 },
      { date: "2026-12-11T00:00:00", count: 3 },
    ],
    visit_sessions: [
      { date: "2026-12-08T00:00:00", count: 3 },
      { date: "2026-12-09T00:00:00", count: 2 },
      { date: "2026-12-10T00:00:00", count: 4 },
      { date: "2026-12-11T00:00:00", count: 3 },
    ],
    checkpoint_events: [
      { date: "2026-12-08T00:00:00", count: 42 },
      { date: "2026-12-09T00:00:00", count: 51 },
      { date: "2026-12-10T00:00:00", count: 68 },
      { date: "2026-12-11T00:00:00", count: 79 },
    ],
    allowed_passages: [
      { date: "2026-12-08T00:00:00", count: 40 },
      { date: "2026-12-09T00:00:00", count: 48 },
      { date: "2026-12-10T00:00:00", count: 64 },
      { date: "2026-12-11T00:00:00", count: 76 },
    ],
    denied_passages: [
      { date: "2026-12-08T00:00:00", count: 2 },
      { date: "2026-12-09T00:00:00", count: 3 },
      { date: "2026-12-10T00:00:00", count: 4 },
      { date: "2026-12-11T00:00:00", count: 3 },
    ],
  },
};

export const OperationsPulse: Story = {
  name: "Dashboard · operations pulse chart",
  render: () => (
    <div className="w-full max-w-6xl">
      <OperationsPulsePanel
        analytics={siteAnalytics}
        range={14}
        useCase="mixed_use"
        isLoading={false}
        isError={false}
        isFetching={false}
        onRetry={() => undefined}
      />
    </div>
  ),
};

const portfolioSites: OrganizationSiteSummary[] = [
  {
    id: "site-1",
    organization_id: "org-demo",
    parent_site_id: null,
    parent_site_name: null,
    name: "Lakeside Court",
    slug: "lakeside-court",
    use_case: "residential",
    description: null,
    address: "Lekki, Lagos",
    timezone: "Africa/Lagos",
    is_active: true,
    place_count: 48,
    child_site_count: 2,
    created_at: "2026-04-10T09:00:00Z",
    updated_at: "2026-12-12T10:00:00Z",
  },
  {
    id: "site-2",
    organization_id: "org-demo",
    parent_site_id: null,
    parent_site_name: null,
    name: "Northstar Plaza",
    slug: "northstar-plaza",
    use_case: "commercial",
    description: null,
    address: "Victoria Island, Lagos",
    timezone: "Africa/Lagos",
    is_active: true,
    place_count: 32,
    child_site_count: 0,
    created_at: "2026-05-04T09:00:00Z",
    updated_at: "2026-12-09T10:00:00Z",
  },
  {
    id: "site-3",
    organization_id: "org-demo",
    parent_site_id: "site-1",
    parent_site_name: "Lakeside Court",
    name: "Harbour House",
    slug: "harbour-house",
    use_case: "hospitality",
    description: null,
    address: "Ikoyi, Lagos",
    timezone: "Africa/Lagos",
    is_active: true,
    place_count: 21,
    child_site_count: 0,
    created_at: "2026-07-11T09:00:00Z",
    updated_at: "2026-12-11T10:00:00Z",
  },
];

export const OrganizationPortfolio: Story = {
  name: "Organization · portfolio pulse and movement",
  render: () => (
    <div className="w-full max-w-6xl">
      <OrganizationPortfolioPulse sites={portfolioSites} />
    </div>
  ),
};

const rooms: HospitalityRoom[] = [
  {
    id: "room-1",
    name: "Marina Suite",
    room_number: "208",
    room_type: "Suite",
    place_group_id: null,
    place_group_name: "Executive rooms",
    floor: "2",
    capacity: 2,
    base_rate: "85000",
    currency: "NGN",
    amenities: ["wifi", "balcony"],
    status: "reserved",
    housekeeping_status: "inspected",
    current_stay_id: null,
    current_guest_name: null,
    next_arrival: "2026-12-14T12:00:00Z",
    next_guest_name: "Ifeoma Nwosu",
    maintenance_open: 0,
    updated_at: "2026-12-13T08:00:00Z",
  },
  {
    id: "room-2",
    name: "Garden Room",
    room_number: "116",
    room_type: "Standard",
    place_group_id: null,
    place_group_name: "Garden rooms",
    floor: "1",
    capacity: 2,
    base_rate: "52000",
    currency: "NGN",
    amenities: ["wifi"],
    status: "available",
    housekeeping_status: "dirty",
    current_stay_id: null,
    current_guest_name: null,
    next_arrival: null,
    next_guest_name: null,
    maintenance_open: 0,
    updated_at: "2026-12-13T07:30:00Z",
  },
  {
    id: "room-3",
    name: "Harbour Twin",
    room_number: "304",
    room_type: "Twin",
    place_group_id: null,
    place_group_name: "Harbour rooms",
    floor: "3",
    capacity: 2,
    base_rate: "62000",
    currency: "NGN",
    amenities: ["wifi", "workspace"],
    status: "out_of_service",
    housekeeping_status: "in_progress",
    current_stay_id: null,
    current_guest_name: null,
    next_arrival: null,
    next_guest_name: null,
    maintenance_open: 1,
    updated_at: "2026-12-13T07:00:00Z",
  },
];

export const HospitalityRoomOperations: Story = {
  name: "Hospitality · room readiness and operations",
  render: () => (
    <div className="grid w-full max-w-6xl gap-4 xl:grid-cols-2">
      <RoomReadinessPanel
        rooms={rooms}
        isLoading={false}
        error={null}
        onRetry={() => undefined}
        siteTimezone="Africa/Lagos"
      />
      <RoomOperationsAnalytics
        rooms={rooms}
        isLoading={false}
        error={null}
        onRetry={() => undefined}
      />
    </div>
  ),
};

export const HospitalityOperatingMetrics: Story = {
  name: "Hospitality · metric strip and readiness states",
  render: () => (
    <div className="w-full max-w-6xl space-y-4">
      <HospitalityMetricStrip
        rooms={rooms}
        reservedCount={7}
        checkedInCount={11}
        arrivalsToday={4}
        departuresToday={3}
        dailyFlowLoading={false}
        dailyFlowError={false}
        roomsLoading={false}
        roomsError={false}
        staysLoading={false}
        staysError={false}
        checkedInLoading={false}
        checkedInError={false}
      />
    </div>
  ),
};

export const OperationalAttentionRows: Story = {
  name: "Dashboard · attention list density and due states",
  render: () => (
    <section className="w-full max-w-2xl overflow-hidden rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)]">
      <header className="border-b border-[var(--vms-line)] px-5 py-4">
        <h2 className="text-base font-semibold">Needs attention</h2>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          Time-sensitive work across Lakeside Court.
        </p>
      </header>
      <div className="divide-y divide-[var(--vms-line)]">
        <AttentionItemRow
          item={{
            code: "charge-overdue-9a",
            kind: "billing",
            subject_type: "charge",
            subject_id: "charge-9a",
            site_id: "site-lakeside",
            place_id: "place-9a",
            place_name: "Apartment 9A",
            party_name: "Zara Bello",
            due_at: "2026-12-10T09:00:00+01:00",
            amount: "96000",
            currency: "NGN",
          }}
          useCase="residential"
          timeZone="Africa/Lagos"
        />
        <AttentionItemRow
          item={{
            code: "maintenance-open-4b",
            kind: "maintenance",
            subject_type: "maintenance_request",
            subject_id: "request-4b",
            site_id: "site-lakeside",
            place_id: "place-4b",
            place_name: "Apartment 4B",
            party_name: "Tunde Okafor",
            due_at: "2026-12-16T15:00:00+01:00",
          }}
          useCase="residential"
          timeZone="Africa/Lagos"
          dense
        />
      </div>
    </section>
  ),
};

const reservedStays: Stay[] = [
  {
    id: "stay-1",
    site_id: "site-3",
    status: "reserved",
    planned_check_in: "2026-12-14T12:00:00Z",
    planned_check_out: "2026-12-17T10:00:00Z",
    actual_check_in: null,
    actual_check_out: null,
    is_overstay: false,
    notes: null,
    guests: [
      {
        id: "guest-1",
        role: "primary",
        party: {
          id: "party-1",
          display_name: "Ifeoma Nwosu",
          email: "ifeoma@example.test",
        },
      },
    ],
    room_assignments: [
      {
        id: "assign-1",
        assigned_from: "2026-12-14T12:00:00Z",
        assigned_to: null,
        room: { id: "room-1", name: "Marina Suite 208" },
      },
    ],
  },
  {
    id: "stay-2",
    site_id: "site-3",
    status: "reserved",
    planned_check_in: "2026-12-15T15:00:00Z",
    planned_check_out: "2026-12-16T10:00:00Z",
    actual_check_in: null,
    actual_check_out: null,
    is_overstay: false,
    notes: null,
    guests: [
      {
        id: "guest-2",
        role: "primary",
        party: {
          id: "party-2",
          display_name: "Chuka Eze",
          email: "chuka@example.test",
        },
      },
    ],
    room_assignments: [
      {
        id: "assign-2",
        assigned_from: "2026-12-15T15:00:00Z",
        assigned_to: null,
        room: { id: "room-2", name: "Garden Room 116" },
      },
    ],
  },
];

export const HotelArrivals: Story = {
  name: "Hospitality · next arrivals list",
  render: () => (
    <div className="w-full max-w-2xl">
      <HotelArrivalsPanel
        siteTimezone="Africa/Lagos"
        stays={reservedStays}
        totalCount={7}
        isLoading={false}
        error={null}
        onRetry={() => undefined}
        onOpenStay={() => undefined}
        authorityMode="inherited"
        authoritativeSiteName="Lakeside Court"
      />
    </div>
  ),
};

export const HospitalityQueueStates: Story = {
  name: "Hospitality · reserved stay loading, error and empty states",
  render: () => (
    <div className="grid w-full max-w-6xl gap-4 lg:grid-cols-3">
      <HotelArrivalsPanel
        stays={[]}
        isLoading
        error={null}
        onOpenStay={() => undefined}
      />
      <HotelArrivalsPanel
        stays={[]}
        isLoading={false}
        error="The reserved stays service is temporarily unavailable."
        onRetry={() => undefined}
        onOpenStay={() => undefined}
      />
      <HotelArrivalsPanel
        stays={[]}
        isLoading={false}
        error={null}
        onOpenStay={() => undefined}
      />
    </div>
  ),
};

const query: AnalyticsQuery = {
  metrics: ["places", "parties"],
  range: 30,
  bucket: "day",
  chart: "line",
};
const trendPoints = [
  { date: "2026-12-08", label: "Dec 8", values: { places: 2, parties: 4 } },
  { date: "2026-12-09", label: "Dec 9", values: { places: 1, parties: 3 } },
  { date: "2026-12-10", label: "Dec 10", values: { places: 3, parties: 5 } },
  { date: "2026-12-11", label: "Dec 11", values: { places: 2, parties: 2 } },
  { date: "2026-12-12", label: "Dec 12", values: { places: 4, parties: 6 } },
];
const observed: AnalyticsObservedPoint[] = trendPoints.map((point) => ({
  metric: "places",
  date: point.date,
  value: point.values.places,
}));
const forecast: AnalyticsForecastPoint[] = [
  { metric: "places", date: "2026-12-13", value: 3, lower: 2, upper: 4 },
  { metric: "places", date: "2026-12-14", value: 4, lower: 2, upper: 6 },
  { metric: "places", date: "2026-12-15", value: 4, lower: 1, upper: 7 },
];
const anomalies: AnalyticsAnomalyPoint[] = [
  {
    metric: "places",
    date: "2026-12-12",
    value: 4,
    expected: 2,
    z_score: 2.1,
    severity: "info",
  },
];

export const AnalyticsObservedAndProjected: Story = {
  name: "Analytics · observed facts and projection",
  render: () => (
    <div className="w-full max-w-6xl">
      <AnalyticsTrendGrid
        query={query}
        useCase="mixed_use"
        points={trendPoints}
        anomalies={anomalies}
        observed={observed}
        forecast={forecast}
        focusedMetric={"places" as AnalyticsSeriesKey}
        onFocus={() => undefined}
        selectedDate={null}
        onSelect={() => undefined}
        isLoading={false}
      />
    </div>
  ),
};
