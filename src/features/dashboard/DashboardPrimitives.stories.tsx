import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Building2,
  CircleAlert,
  DoorOpen,
  UsersRound,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { MetricStrip } from "./MetricStrip";
import {
  DashboardSkeleton,
  PanelState,
  ReportPanel,
  StaleDataBanner,
} from "./DashboardPrimitives";

const meta = {
  play: playStorySmoke,
  title: "Patterns/Dashboard/Shared panels",
  component: ReportPanel,
  args: {
    title: "Dashboard panel",
    description: "A shared report panel for property operations.",
    children: null,
  },
  parameters: { layout: "fullscreen" },
  tags: ["autodocs"],
} satisfies Meta<typeof ReportPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Metrics: Story = {
  render: () => (
    <div className="w-full max-w-6xl">
      <MetricStrip
        label="Lakeside Court operating metrics"
        metrics={[
          {
            label: "Managed places",
            value: 48,
            detail: "All residential units and shared spaces",
            icon: Building2,
            tone: "neutral",
            progress: { value: 44, max: 48, label: "44 of 48 places occupied" },
            status: { label: "92% occupied", tone: "success" },
          },
          {
            label: "Active residents",
            value: 126,
            detail: "Across 44 occupied places",
            hint: "Counts active person to Place relationships at this Site.",
            icon: UsersRound,
            tone: "info",
            sparkline: {
              values: [112, 114, 117, 120, 121, 126],
              label: "Resident count over six days",
            },
          },
          {
            label: "Open balance",
            value: "NGN 245k",
            detail: "Across 18 unpaid charges",
            icon: Banknote,
            tone: "warning",
            attention: true,
            status: { label: "7 overdue", tone: "warning" },
          },
          {
            label: "Visitor arrivals",
            value: 32,
            detail: "Today · 4 currently on Site",
            icon: DoorOpen,
            tone: "success",
            sparkline: {
              values: [18, 23, 20, 27, 24, 32],
              label: "Visitor arrivals over six days",
            },
          },
        ]}
      />
    </div>
  ),
};

export const MetricLoadingAndUnavailable: Story = {
  render: () => (
    <div className="w-full max-w-6xl">
      <MetricStrip
        label="Loading Site metrics"
        metrics={[
          {
            label: "Active residents",
            value: "",
            detail: "",
            icon: UsersRound,
            state: "loading",
          },
          {
            label: "Open charges",
            value: "",
            detail: "",
            icon: Banknote,
            state: "error",
            tone: "warning",
          },
          {
            label: "Managed places",
            value: 48,
            detail: "Last updated just now",
            icon: Building2,
          },
        ]}
      />
    </div>
  ),
};

export const ReportPanelWithData: Story = {
  render: () => (
    <div className="grid w-full max-w-6xl gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
      <ReportPanel
        eyebrow="Site operations"
        title="Recent activity"
        description="The latest changes across Lakeside Court."
        action={
          <Button variant="secondary" size="sm">
            View activity
          </Button>
        }
        footer="Updated just now · Showing the latest 3 of 18 events"
      >
        <ol className="divide-y divide-[var(--vms-line)] px-4">
          {[
            ["08:42", "Visitor checked in", "Ada Okafor · Apartment 4B"],
            ["08:15", "Charge payment received", "NGN 42,000 · Apartment 8C"],
            [
              "Yesterday",
              "Maintenance request updated",
              "Water leak · Suite 12",
            ],
          ].map(([time, title, detail]) => (
            <li key={title} className="flex items-start gap-4 py-3">
              <time className="w-16 shrink-0 pt-0.5 text-xs tabular-nums text-[var(--vms-ink-muted)]">
                {time}
              </time>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[var(--vms-ink)]">
                  {title}
                </p>
                <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                  {detail}
                </p>
              </div>
              <ArrowUpRight
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vms-ink-muted)]"
                aria-hidden="true"
              />
            </li>
          ))}
        </ol>
      </ReportPanel>
      <ReportPanel
        title="Occupancy"
        description="Current places by occupancy state."
        action={<Badge variant="success">92% occupied</Badge>}
        bodyClassName="p-4"
      >
        <div className="space-y-4">
          {[
            { label: "Occupied", value: 44, width: "92%" },
            { label: "Vacant", value: 4, width: "8%" },
          ].map((item) => (
            <div key={item.label}>
              <div className="mb-1.5 flex justify-between text-xs">
                <span>{item.label}</span>
                <span className="tabular-nums">{item.value}</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--vms-surface-subtle)]">
                <div
                  className="h-2 rounded-full bg-[var(--vms-data-primary)]"
                  style={{ width: item.width }}
                />
              </div>
            </div>
          ))}
        </div>
      </ReportPanel>
    </div>
  ),
};

export const PanelStates: Story = {
  render: () => (
    <div className="grid w-full max-w-6xl gap-4 md:grid-cols-2">
      <ReportPanel
        title="Loading places"
        description="Preparing current Site records."
      >
        <PanelState
          kind="loading"
          title="Loading places"
          description="The list will appear when Site records are ready."
        />
      </ReportPanel>
      <ReportPanel
        title="No access events"
        description="No visitor activity in this period."
      >
        <PanelState
          kind="empty"
          title="No access events yet"
          description="Visitor check-ins will appear here after the first arrival."
        />
      </ReportPanel>
      <ReportPanel
        title="Could not load charges"
        description="Balances for this Site."
      >
        <PanelState
          kind="error"
          title="Charges are temporarily unavailable"
          description="Retry to load the latest balances."
          onRetry={() => undefined}
        />
      </ReportPanel>
      <ReportPanel
        title="Last available results"
        description="A failed refresh keeps prior data visible."
      >
        <div className="space-y-3 p-4">
          <StaleDataBanner
            message="Showing the last successful refresh from 10 minutes ago."
            onRetry={() => undefined}
            isRetrying={false}
          />
          <div className="flex items-center justify-between rounded-md border border-[var(--vms-line)] p-3 text-sm">
            <span>Open charges</span>
            <span className="font-medium">18 records</span>
          </div>
        </div>
      </ReportPanel>
    </div>
  ),
};

export const DashboardInitialLoad: Story = {
  render: () => (
    <div className="w-full max-w-6xl">
      <DashboardSkeleton />
    </div>
  ),
};

export const DensePanel: Story = {
  render: () => (
    <div className="w-full max-w-xl">
      <ReportPanel
        dense
        title="Attention queue"
        description="Items needing a decision."
        action={<Badge variant="warning">3 open</Badge>}
      >
        <ul className="divide-y divide-[var(--vms-line)] text-sm">
          <li className="flex items-center gap-2 p-3">
            <CircleAlert className="h-4 w-4 text-[var(--vms-warning)]" />
            <span className="min-w-0 flex-1">Payment needs reconciliation</span>
            <ArrowDownRight className="h-4 w-4 text-[var(--vms-ink-muted)]" />
          </li>
          <li className="flex items-center gap-2 p-3">
            <CircleAlert className="h-4 w-4 text-[var(--vms-warning)]" />
            <span className="min-w-0 flex-1">Access request needs review</span>
            <ArrowDownRight className="h-4 w-4 text-[var(--vms-ink-muted)]" />
          </li>
        </ul>
      </ReportPanel>
    </div>
  ),
};
