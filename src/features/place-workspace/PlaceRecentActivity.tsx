import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { formatDate, formatTime } from "@/lib/datetime";
import { PlaceRowSkeleton } from "./ui";

export type PlaceActivityEntry = {
  id: string;
  icon: LucideIcon;
  title: string;
  meta: string;
  when: string;
  href: string;
};

type PlaceRecentActivityProps = {
  entries: readonly PlaceActivityEntry[];
  isLoading: boolean;
  hasActivity: boolean;
  activityHref: string;
  hasFailedSources: boolean;
  siteTimezone: string | null;
};

export function PlaceRecentActivity({
  entries,
  isLoading,
  hasActivity,
  activityHref,
  hasFailedSources,
  siteTimezone,
}: PlaceRecentActivityProps) {
  return (
    <section
      aria-labelledby="place-recent-activity-heading"
      className="rounded-2xl border border-[var(--vms-line)] bg-white px-5 py-4 shadow-sm sm:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="place-recent-activity-heading"
            className="text-xl font-semibold tracking-[-0.025em]"
          >
            Recent activity
          </h2>
          <p className="mt-0.5 text-sm text-[var(--vms-ink-muted)]">
            Your latest visits, requests and account activity.
          </p>
        </div>
        {hasActivity ? (
          <Link
            href={activityHref}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--vms-ink)] underline-offset-2 hover:underline"
          >
            View all <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        ) : null}
      </div>
      {isLoading ? (
        <PlaceRowSkeleton rows={3} />
      ) : entries.length ? (
        <ol className="relative mt-4 before:absolute before:bottom-7 before:left-[8px] before:top-5 before:w-px before:bg-[var(--vms-line)]">
          {entries.slice(0, 3).map((entry) => (
            <li
              key={entry.id}
              className="relative grid grid-cols-[18px_minmax(0,1fr)] items-start gap-x-3 gap-y-1 border-b border-[var(--vms-line)] py-3 last:border-b-0 sm:grid-cols-[18px_125px_42px_minmax(0,1fr)] sm:items-center sm:gap-y-0 sm:py-2.5"
            >
              <span
                aria-hidden
                className="z-10 ml-[4px] mt-[7px] size-[9px] rounded-full bg-[var(--vms-coral)] sm:mt-0"
              />
              <time
                dateTime={entry.when}
                className="col-start-2 flex min-w-0 flex-wrap items-center gap-x-2 text-xs leading-5 sm:block"
              >
                <span className="shrink-0 font-semibold sm:block">
                  {formatDate(entry.when, siteTimezone)}
                </span>
                <span className="text-[var(--vms-ink-muted)] sm:block">
                  {formatTime(entry.when, siteTimezone)}
                </span>
              </time>
              <div className="col-start-2 row-start-2 flex min-w-0 items-start gap-3 sm:contents">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)] sm:col-start-3 sm:row-start-1 sm:size-9">
                  <entry.icon aria-hidden className="size-4" />
                </span>
                <span className="min-w-0 flex-1 sm:col-start-4 sm:row-start-1">
                  <Link
                    href={entry.href}
                    className="block break-words text-sm font-semibold underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] sm:truncate"
                  >
                    {entry.title}
                  </Link>
                  <span className="mt-0.5 block break-words text-xs text-[var(--vms-ink-muted)] sm:truncate">
                    {entry.meta}
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-5 text-sm text-[var(--vms-ink-muted)]">
          {hasFailedSources
            ? "Activity could not be confirmed. Retry the affected sections above."
            : "No activity recorded yet."}
        </p>
      )}
    </section>
  );
}
