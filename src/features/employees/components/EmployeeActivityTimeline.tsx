import { ChevronLeft, ChevronRight, History } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { formatDateTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";

import type { SiteEmployeeEvent } from "../api";

export function EmployeeActivityTimeline({
  events,
  page,
  totalPages,
  isPending,
  isError,
  isFetching,
  errorMessage,
  onRetry,
  onPageChange,
  timeZone = null,
}: {
  events: SiteEmployeeEvent[] | undefined;
  page: number;
  totalPages: number;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  errorMessage?: string | null;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  timeZone?: string | null;
}) {
  const items = events ?? [];

  return (
    <section
      aria-labelledby="employee-activity-heading"
      className="space-y-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5"
    >
      <div>
        <h2
          id="employee-activity-heading"
          className="flex items-center gap-2 text-lg font-semibold text-[var(--vms-ink)]"
        >
          <History className="h-5 w-5" aria-hidden="true" />
          Activity timeline
        </h2>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          Lifecycle, role, badge and onboarding events recorded for this
          employee.
        </p>
      </div>

      {isPending ? (
        <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
          Loading employee activity…
        </p>
      ) : isError && !items.length ? (
        <InlineAlert
          tone="danger"
          title="Activity could not be loaded"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              isLoading={isFetching}
              onClick={onRetry}
            >
              Retry
            </Button>
          }
        >
          {errorMessage || "The employee activity timeline could not be loaded."}
        </InlineAlert>
      ) : items.length ? (
        <>
          {isError ? (
            <InlineAlert
              tone="warning"
              title="Activity could not be refreshed"
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11"
                  isLoading={isFetching}
                  onClick={onRetry}
                >
                  Retry
                </Button>
              }
            >
              Showing the last loaded activity events.
            </InlineAlert>
          ) : null}
          <ol className="space-y-3">
            {items.map((event) => (
              <li
                key={event.id}
                className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--vms-ink)]">
                      {humanize(event.event_type)}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                      {event.actor_name || "System"}
                      {event.source ? ` · ${humanize(event.source)}` : ""}
                    </p>
                  </div>
                  <time
                    dateTime={event.occurred_at}
                    className="text-xs text-[var(--vms-ink-muted)]"
                  >
                    {formatDateTime(event.occurred_at, timeZone)}
                  </time>
                </div>
                {event.reason ? (
                  <p className="mt-2 text-sm text-[var(--vms-ink)]">
                    {event.reason}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-[var(--vms-ink-muted)]">
                Page {page} of {totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label="Previous activity page"
                  disabled={page <= 1 || isFetching}
                  onClick={() => onPageChange(Math.max(1, page - 1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label="Next activity page"
                  disabled={page >= totalPages || isFetching}
                  onClick={() => onPageChange(page + 1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <p className="text-sm text-[var(--vms-ink-muted)]">
          No employee activity has been recorded yet.
        </p>
      )}
    </section>
  );
}
