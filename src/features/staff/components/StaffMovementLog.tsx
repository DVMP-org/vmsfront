"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCcw, ScanLine } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { parseApiError } from "@/lib/error-utils";
import { formatDateTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";

import { movementLogScopeLabel, type StaffMovementLogScope } from "../lib";
import { useStaffMovementLog } from "../queries";

export function StaffMovementLog({
  siteId,
  scope,
  timeZone = null,
}: {
  siteId: string;
  scope: StaffMovementLogScope;
  timeZone?: string | null;
}) {
  const [page, setPage] = useState(1);
  const history = useStaffMovementLog(siteId, page);
  const items = history.data?.items ?? [];
  const totalPages = history.data?.total_pages ?? 0;
  const noAssignment =
    history.isError &&
    /no checkpoint is assigned/i.test(parseApiError(history.error).message);

  return (
    <section
      id="movement-log"
      className="scroll-mt-24 space-y-4"
      aria-labelledby="staff-movement-log-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            id="staff-movement-log-heading"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <ScanLine className="h-5 w-5" aria-hidden="true" />
            Movement log
          </h3>
          <p className="mt-1 max-w-2xl text-sm text-[var(--vms-ink-muted)]">
            {scope === "all_site"
              ? "Movement recorded at every checkpoint in this Site."
              : "Movement recorded at the checkpoint assigned to you."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="info">{movementLogScopeLabel(scope)}</Badge>
          <Button
            type="button"
            size="sm"
            variant="outline"
            isLoading={history.isFetching}
            disabled={history.isFetching}
            onClick={() => void history.refetch()}
          >
            <RefreshCcw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {history.isPending ? (
        <p role="status">Loading movement log…</p>
      ) : noAssignment ? (
        <InlineAlert tone="warning" title="No checkpoint assigned">
          A Site administrator must assign you to a checkpoint before you can
          view movement here.
        </InlineAlert>
      ) : history.isError ? (
        <InlineAlert tone="danger" title="Could not load movement log">
          {parseApiError(history.error).message}
        </InlineAlert>
      ) : items.length ? (
        <>
          <div className="space-y-3 md:hidden">
            {items.map((event) => (
              <article
                key={event.id}
                className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {event.person_name || "Unknown credential"}
                    </p>
                    <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                      <time dateTime={event.occurred_at}>
                        {formatDateTime(event.occurred_at, timeZone)}
                      </time>
                    </p>
                  </div>
                  <Badge
                    variant={
                      event.outcome === "allowed" ? "success" : "danger"
                    }
                  >
                    {humanize(event.outcome)}
                  </Badge>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Checkpoint</dt>
                    <dd className="mt-0.5 font-medium">
                      {event.gate_name || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Movement</dt>
                    <dd className="mt-0.5 font-medium">
                      {humanize(event.direction)}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] md:block">
            <table className="w-full min-w-[620px] text-left text-sm">
              <caption className="sr-only">
                Checkpoint movement log for {movementLogScopeLabel(scope)}
              </caption>
              <thead className="border-b border-[var(--vms-line)] text-xs uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Time
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Person
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Checkpoint
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Movement
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Decision
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((event) => (
                  <tr
                    key={event.id}
                    className="border-b border-[var(--vms-line)] last:border-0"
                  >
                    <td className="px-4 py-3 text-[var(--vms-ink-muted)]">
                      <time dateTime={event.occurred_at}>
                        {formatDateTime(event.occurred_at, timeZone)}
                      </time>
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {event.person_name || "Unknown credential"}
                    </td>
                    <td className="px-4 py-3 text-[var(--vms-ink-muted)]">
                      {event.gate_name || "—"}
                    </td>
                    <td className="px-4 py-3">{humanize(event.direction)}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          event.outcome === "allowed" ? "success" : "danger"
                        }
                      >
                        {humanize(event.outcome)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-[var(--vms-ink-muted)]">
                Page {history.data?.page ?? page} of {totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1 || history.isFetching}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages || history.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState
          title="No movement recorded"
          description="Entries and exits recorded at the permitted checkpoints will appear here."
        />
      )}
    </section>
  );
}
