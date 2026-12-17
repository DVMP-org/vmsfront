"use client";

import Link from "next/link";
import { ArrowRight, Clock3 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { formatOverviewRelativeTime } from "./overview-time";

export interface ResidentialActivityEntry {
  id: string;
  icon: LucideIcon;
  title: string;
  detail: string;
  occurredAt: string;
  tone: "success" | "info" | "warning";
}

export function ResidentialRecentActivity({
  entries,
  timeZone,
  announcementsError,
  canManageVisitors,
}: {
  entries: ResidentialActivityEntry[];
  timeZone?: string | null;
  announcementsError: string | null;
  canManageVisitors: boolean;
}) {
  return (
    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
      <div className="border-b border-[var(--vms-line)] px-4 py-4">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Clock3 className="h-4 w-4" aria-hidden="true" />
          Recent activity
        </h2>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          Latest unit, household and operations updates.
        </p>
      </div>
      {entries.length ? (
        <ol className="space-y-0 px-4">
          {entries.map((entry, index) => {
            const Icon = entry.icon;
            const toneClass = {
              success:
                "bg-[var(--vms-success-subtle)] text-[var(--vms-success)]",
              info: "bg-[color-mix(in_srgb,var(--vms-info)_9%,white)] text-[var(--vms-info)]",
              warning:
                "bg-[var(--vms-warning-subtle)] text-[var(--vms-warning)]",
            }[entry.tone];
            return (
              <li
                key={entry.id}
                className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-4"
              >
                {index < entries.length - 1 ? (
                  <span
                    className="absolute bottom-0 left-[17px] top-12 w-px bg-[var(--vms-line)]"
                    aria-hidden="true"
                  />
                ) : null}
                <span
                  className={`relative z-10 grid h-9 w-9 place-items-center rounded-full ${toneClass}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <strong className="text-sm">{entry.title}</strong>
                    <time
                      dateTime={entry.occurredAt}
                      className="shrink-0 text-[11px] text-[var(--vms-ink-muted)]"
                    >
                      {formatOverviewRelativeTime(entry.occurredAt, timeZone)}
                    </time>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                    {entry.detail}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="p-5 text-sm text-[var(--vms-ink-muted)]">
          {announcementsError
            ? "No recent activity is available while announcements are offline."
            : "No recent residential activity has been recorded."}
        </div>
      )}
      <div className="flex flex-wrap gap-4 border-t border-[var(--vms-line)] px-4 py-3">
        <Link
          href="/admin/residential/maintenance"
          className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline"
        >
          Maintenance
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        {canManageVisitors ? (
          <Link
            href="/admin/invitations"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline"
          >
            Visitor access
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </section>
  );
}
