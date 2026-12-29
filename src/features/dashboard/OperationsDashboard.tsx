"use client";

import { MetricStrip } from "@/features/dashboard/MetricStrip";

import Link from "next/link";
import {
  Building2,
  CalendarDays,
  Clock3,
  DoorOpen,
  RefreshCcw,
  ShieldAlert,
  Users,
  UsersRound,
} from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDateTime, formatTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import type {
  AdminDashboard,
  AnalyticsSummary,
  AnalyticsTimeSeries,
  OperationsAttention,
} from "@/types";
import type { PluginWidgetHostContext } from "@dvmp-org/plugin-sdk";
import { PluginWidgetSlot } from "@/features/plugin-contributions/PluginWidgetSlot";
import { OperationsPulsePanel } from "./OperationsPulsePanel";
import type { DashboardRange } from "./domain-resources";
import { AttentionQueue } from "./AttentionQueue";
import {
  PanelState,
  ReportPanel,
  SeeAllLink,
  StaleDataBanner,
} from "./DashboardPrimitives";

/** Daily counts for a sparkline, oldest first; tolerant of a missing series. */
function dailyCounts(
  analytics: AnalyticsSummary | undefined,
  key: keyof AnalyticsTimeSeries,
  days = 7,
) {
  const points = analytics?.time_series?.[key];
  if (!Array.isArray(points)) return [];
  return points
    .slice(-days)
    .map((point) => (Number.isFinite(point?.count) ? point.count : 0));
}

function movementLabel(direction: string) {
  if (direction === "entry") return "Entry";
  if (direction === "exit") return "Exit";
  return humanize(direction);
}

function outcomeVariant(outcome: string) {
  if (outcome === "allowed" || outcome === "completed")
    return "success" as const;
  if (outcome === "denied" || outcome === "failed") return "danger" as const;
  return "warning" as const;
}

export function OperationsDashboard({
  data,
  analytics,
  analyticsPending,
  analyticsError,
  analyticsFetching,
  attention,
  attentionPending,
  attentionError,
  attentionFetching,
  onRetryAttention,
  range,
  onRangeChange,
  onRetryAnalytics,
  isStale,
  isFetching,
  onRetryDashboard,
  propertyName,
  organizationName,
  useCase,
  updatedAt,
  siteTimezone,
  setupPanel,
  pluginWidgetContext,
}: {
  data: AdminDashboard;
  analytics?: AnalyticsSummary;
  analyticsPending: boolean;
  analyticsError: boolean;
  analyticsFetching: boolean;
  attention?: OperationsAttention;
  attentionPending: boolean;
  attentionError: boolean;
  attentionFetching: boolean;
  onRetryAttention: () => void;
  range: DashboardRange;
  onRangeChange: (range: DashboardRange) => void;
  onRetryAnalytics: () => void;
  isStale: boolean;
  isFetching: boolean;
  onRetryDashboard: () => void;
  propertyName: string;
  organizationName: string;
  useCase: string;
  updatedAt?: number;
  siteTimezone?: string | null;
  setupPanel?: React.ReactNode;
  pluginWidgetContext: PluginWidgetHostContext;
}) {
  const metrics = data.metrics;
  const activeProperties = data.root_places.filter((place) => place.is_active);
  const invitationTrend = dailyCounts(analytics, "visit_authorizations");
  const checkpointTrend = dailyCounts(analytics, "checkpoint_events");

  return (
    <div className="space-y-4 pb-10 text-[var(--vms-ink)]">
      {isStale ? (
        <StaleDataBanner
          message="The latest dashboard snapshot could not be loaded. The last successful results remain visible."
          onRetry={onRetryDashboard}
          isRetrying={isFetching}
        />
      ) : null}

      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <Building2 className="h-3.5 w-3.5" aria-hidden />
            <span>{organizationName}</span>
            <span aria-hidden>/</span>
            <span>{propertyName}</span>
            <Badge variant="neutral" className="capitalize">
              {useCase}
            </Badge>
          </span>
        }
        title="Site operations"
        description={`Access exceptions, movement and activity for ${propertyName}.`}
        primaryAction={
          <>
            <Button variant="secondary" size="sm" asChild>
              <Link href="/admin/attention">
                <ShieldAlert className="h-4 w-4" aria-hidden />
                Attention board
              </Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/admin/checkpoints/console">
                <Building2 className="h-4 w-4" aria-hidden />
                Open check-in console
              </Link>
            </Button>
          </>
        }
      />

      {setupPanel}

      <section
        aria-label="Dashboard filters"
        className="flex flex-col gap-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 sm:flex-row sm:flex-wrap sm:items-end"
      >
        <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold text-[var(--vms-ink-muted)] sm:max-w-56">
          Site
          <span className="flex min-h-10 items-center rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-3 text-sm font-medium text-[var(--vms-ink)]">
            {propertyName}
          </span>
        </label>
        <label className="grid gap-1 text-xs font-semibold text-[var(--vms-ink-muted)]">
          Reporting period
          <select
            value={range}
            onChange={(event) =>
              onRangeChange(Number(event.target.value) as DashboardRange)
            }
            className="min-h-10 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm font-medium text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>
        </label>
        <div className="flex min-h-10 items-center gap-2 text-xs text-[var(--vms-ink-muted)] sm:ml-auto">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden />
          <span>
            {updatedAt
              ? `Updated ${formatTime(updatedAt, siteTimezone)}`
              : "Not refreshed yet"}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Refresh dashboard"
            onClick={onRetryDashboard}
            isLoading={isFetching}
          >
            <RefreshCcw className="h-3.5 w-3.5" aria-hidden />
          </Button>
        </div>
      </section>

      <MetricStrip
        mobileColumns={2}
        collapsibleAfter={3}
        moreLabel="More Site metrics"
        metrics={[
          {
            label: "On site",
            value: metrics.active_checkpoint_presences,
            detail: `${metrics.active_visit_sessions} active visit sessions`,
            icon: UsersRound,
            href: "/admin/passages",
            tone: "success",
            progress: {
              value: metrics.active_checkpoint_presences,
              max: Math.max(
                metrics.active_visit_sessions,
                metrics.active_checkpoint_presences,
                1,
              ),
              label: `${metrics.active_checkpoint_presences} people on site across ${metrics.active_visit_sessions} visit sessions`,
            },
          },
          {
            label: "Active invitations",
            value: metrics.active_visit_authorizations,
            detail: "Valid right now",
            icon: ShieldAlert,
            tone: "warning",
            sparkline:
              invitationTrend.length > 1
                ? {
                    values: invitationTrend,
                    label: "Invitations issued per day, last 7 recorded days",
                  }
                : undefined,
          },
          {
            label: "Active Places",
            value: activeProperties.length,
            detail: `${data.root_places.length} root Places`,
            icon: Building2,
            tone: "success",
            progress: {
              value: activeProperties.length,
              max: Math.max(data.root_places.length, 1),
              label: `${activeProperties.length} of ${data.root_places.length} root Places are active`,
            },
          },
          {
            label: "People in directory",
            value: metrics.total_parties,
            detail: `${metrics.active_relationships} active place relationships`,
            icon: Users,
            tone: "info",
          },
          {
            label: "Recent entries",
            value: countDirection(data, "entry"),
            detail: `${countDirection(data, "exit")} exits in the recent feed`,
            icon: DoorOpen,
            href: "/admin/passages",
            tone: "neutral",
          },
          {
            label: "Checkpoint events",
            value: metrics.checkpoint_events_today,
            detail: "Recorded today across the Site",
            icon: Clock3,
            href: "/admin/passages",
            tone: "info",
            sparkline:
              checkpointTrend.length > 1
                ? {
                    values: checkpointTrend,
                    label: "Checkpoint events per day, last 7 recorded days",
                  }
                : undefined,
          },
        ]}
      />

      <PluginWidgetSlot
        slot="site.dashboard.my_work"
        context={pluginWidgetContext}
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)]">
        <div className="space-y-4 xl:order-2">
          <PluginWidgetSlot
            slot="site.dashboard.attention"
            context={pluginWidgetContext}
          />
          <AttentionQueue
            queue={attention}
            useCase={useCase}
            propertyName={propertyName}
            timeZone={siteTimezone}
            isLoading={attentionPending}
            isError={attentionError}
            isRetrying={attentionFetching}
            onRetry={onRetryAttention}
          />
        </div>

        <OperationsPulsePanel
          className="xl:order-1"
          analytics={analytics}
          range={range}
          useCase={useCase}
          isLoading={analyticsPending}
          isError={analyticsError}
          isFetching={analyticsFetching}
          onRetry={onRetryAnalytics}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)]">
        <ActivityRegister
          data={data}
          propertyName={propertyName}
          timeZone={siteTimezone}
        />

        <ReportPanel
          title="Place scope"
          description="Current root Places in this Site workspace."
          footer={
            data.root_places.length
              ? `Showing ${Math.min(data.root_places.length, 5)} of ${data.root_places.length} root Places.`
              : undefined
          }
        >
          {data.root_places.length ? (
            <div className="divide-y divide-[var(--vms-line)]">
              {data.root_places.slice(0, 5).map((place) => (
                <div
                  key={place.id}
                  className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)] sm:px-5"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)]">
                    <Building2
                      className="h-4 w-4 text-[var(--vms-ink-muted)]"
                      aria-hidden
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-sm font-semibold">
                      {place.name}
                    </strong>
                    <span className="block truncate text-xs text-[var(--vms-ink-muted)]">
                      {humanize(place.kind)} · {humanize(useCase)}
                    </span>
                  </span>
                  <Badge variant={place.is_active ? "success" : "neutral"}>
                    {place.is_active ? "Active" : "Archived"}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <PanelState
              kind="empty"
              compact
              title="No Places in scope"
              description="Create the first Place in this Site to begin operating this organization."
            />
          )}
        </ReportPanel>
      </div>
    </div>
  );
}

function countDirection(data: AdminDashboard, direction: "entry" | "exit") {
  return data.recent_checkpoint_events.filter(
    (event) => event.direction === direction,
  ).length;
}

function ActivityRegister({
  data,
  propertyName,
  timeZone,
}: {
  data: AdminDashboard;
  propertyName: string;
  timeZone?: string | null;
}) {
  const events = data.recent_checkpoint_events.slice(0, 12);

  return (
    <ReportPanel
      title="Recent checkpoint activity"
      description="The latest access decisions and observed movement for this Site."
      action={<SeeAllLink href="/admin/passages">Open register</SeeAllLink>}
      footer={`Showing ${events.length} of ${data.recent_checkpoint_events.length} recent checkpoint events.`}
    >
      {events.length ? (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <caption className="sr-only">
                Recent checkpoint activity for {propertyName}
              </caption>
              <thead className="bg-[var(--vms-surface-subtle)] text-[11px] uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                <tr>
                  <th scope="col" className="px-5 py-2.5 font-semibold">
                    Date and time
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Movement
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Gate
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Result
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Reason
                  </th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr
                    key={event.id}
                    className="border-t border-[var(--vms-line)] hover:bg-[var(--vms-surface-subtle)]"
                  >
                    <td className="whitespace-nowrap px-5 py-3 text-[var(--vms-ink-muted)]">
                      <time dateTime={event.occurred_at}>
                        {formatDateTime(event.occurred_at, timeZone)}
                      </time>
                    </td>
                    <td className="px-4 py-3 font-medium capitalize">
                      {movementLabel(event.direction)}
                    </td>
                    <td className="px-4 py-3 text-[var(--vms-ink-muted)]">
                      {event.gate_id}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={outcomeVariant(event.outcome)}>
                        {humanize(event.outcome)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-[var(--vms-ink-muted)]">
                      {humanize(event.reason_code) || "Not recorded"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ol className="divide-y divide-[var(--vms-line)] md:hidden">
            {events.map((event) => (
              <li key={event.id} className="px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold capitalize">
                      {movementLabel(event.direction)}
                    </p>
                    <time
                      dateTime={event.occurred_at}
                      className="mt-1 block text-xs text-[var(--vms-ink-muted)]"
                    >
                      {formatDateTime(event.occurred_at, timeZone)}
                    </time>
                  </div>
                  <Badge variant={outcomeVariant(event.outcome)}>
                    {humanize(event.outcome)}
                  </Badge>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Gate</dt>
                    <dd className="mt-1 font-medium">{event.gate_id}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Reason</dt>
                    <dd className="mt-1 font-medium">
                      {humanize(event.reason_code) || "Not recorded"}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <PanelState
          kind="empty"
          compact
          title="No checkpoint activity yet"
          description="Entries, exits, and decision outcomes will appear here as people pass through configured checkpoints."
        />
      )}
    </ReportPanel>
  );
}
