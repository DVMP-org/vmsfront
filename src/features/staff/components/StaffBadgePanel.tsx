"use client";

import { BadgeCheck, RefreshCcw } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDateTime, isPast } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";

import type { StaffBadge, StaffContext } from "../api";
import { staffBadgeStatusTone, staffBadgeTypeLabel } from "../lib";
import { useStaffBadges } from "../queries";

function badgeStatus(badge: StaffBadge) {
  const expired =
    badge.status === "active" &&
    Boolean(badge.expires_at) &&
    isPast(badge.expires_at);
  return {
    label: expired ? "Expired" : humanize(badge.status),
    tone: expired ? ("warning" as const) : staffBadgeStatusTone(badge.status),
  };
}

function ActiveBadgeCard({
  badge,
  context,
}: {
  badge: StaffBadge;
  context: StaffContext;
}) {
  const status = badgeStatus(badge);
  return (
    <article className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-[var(--vms-ink)]">
            {badge.label || staffBadgeTypeLabel(badge.credential_type)}
          </h3>
          <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
            {context.employee_name}
            {context.employee_number ? ` · ${context.employee_number}` : ""} ·{" "}
            {context.site.name}
          </p>
        </div>
        <Badge variant={status.tone}>{status.label}</Badge>
      </div>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Badge type
          </dt>
          <dd className="mt-0.5 text-sm font-medium">
            {staffBadgeTypeLabel(badge.credential_type)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Issued
          </dt>
          <dd className="mt-0.5 text-sm font-medium">
            {formatDateTime(badge.issued_at, context.site.timezone)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Expires
          </dt>
          <dd className="mt-0.5 text-sm font-medium">
            {badge.expires_at
              ? formatDateTime(badge.expires_at, context.site.timezone)
              : "No expiry"}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Last used
          </dt>
          <dd className="mt-0.5 text-sm font-medium">
            {badge.last_used_at
              ? formatDateTime(badge.last_used_at, context.site.timezone)
              : "Not used yet"}
          </dd>
        </div>
      </dl>
      <p className="mt-4 text-sm text-[var(--vms-ink-muted)]">
        {status.label === "Expired"
          ? "This badge has expired. Ask a Site administrator for a replacement."
          : "Use this badge at Site checkpoints. Ask a Site administrator if you need a replacement."}
      </p>
    </article>
  );
}

export function StaffBadgePanel({
  siteId,
  context,
}: {
  siteId: string;
  context: StaffContext;
}) {
  const badges = useStaffBadges(siteId);
  const credentials = badges.data?.credentials ?? [];
  const active = credentials.filter((item) => item.status === "active");
  const history = credentials.filter((item) => item.status !== "active");
  const latestInactive = history.at(-1);

  return (
    <section
      aria-labelledby="staff-badge-heading"
      className="space-y-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5"
    >
      <div>
        <h2
          id="staff-badge-heading"
          className="flex items-center gap-2 text-lg font-semibold text-[var(--vms-ink)]"
        >
          <BadgeCheck className="h-5 w-5" aria-hidden="true" />
          Checkpoint badge
        </h2>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          Your employee badge for Site checkpoints.
        </p>
      </div>

      {badges.isPending ? (
        <div
          role="status"
          aria-label="Loading employee badge"
          className="space-y-3"
        >
          <Skeleton className="h-36 w-full" />
        </div>
      ) : badges.isError ? (
        <InlineAlert
          tone="danger"
          title="Could not load badge"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              isLoading={badges.isFetching}
              onClick={() => void badges.refetch()}
            >
              <RefreshCcw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
          }
        >
          {parseApiError(badges.error).message}
        </InlineAlert>
      ) : !credentials.length ? (
        <EmptyState
          icon={BadgeCheck}
          title="No badge issued"
          description="Ask a Site administrator to issue your employee badge."
          className="min-h-0 py-5"
        />
      ) : (
        <>
          {active.length ? (
            <div className="space-y-3">
              {active.map((badge) => (
                <ActiveBadgeCard
                  key={badge.id}
                  badge={badge}
                  context={context}
                />
              ))}
            </div>
          ) : (
            <InlineAlert tone="warning" title="No active badge">
              {latestInactive
                ? `Your latest badge is ${humanize(latestInactive.status).toLowerCase()}. Ask a Site administrator to issue a new one.`
                : "Ask a Site administrator to issue a new badge."}
            </InlineAlert>
          )}

          {history.length ? (
            <div className="border-t border-[var(--vms-line)] pt-4">
              <h3 className="text-sm font-semibold text-[var(--vms-ink)]">
                Badge history
              </h3>
              <ul className="mt-2 space-y-2">
                {history.map((badge) => {
                  const status = badgeStatus(badge);
                  return (
                    <li
                      key={badge.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--vms-ink)]">
                          {badge.label ||
                            staffBadgeTypeLabel(badge.credential_type)}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                          {staffBadgeTypeLabel(badge.credential_type)} · Issued{" "}
                          {formatDateTime(badge.issued_at, context.site.timezone)}
                        </p>
                      </div>
                      <Badge variant={status.tone}>{status.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
