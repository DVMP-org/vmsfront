"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { parseApiError } from "@/lib/error-utils";
import { cn } from "@/lib/utils";
import { fieldControlClassName } from "@/components/ui/form/Field";
import type { WorkspaceRelationship } from "@/types";
import {
  useInvitationSiteTimezone,
  usePlaceInvitations,
  useRevokeInvitation,
} from "./queries";
import {
  PAGE_SIZE,
  MAX_INVITATION_GUESTS,
  bucketInvitations,
  clampMaxUses,
  filterInvitations,
  type InvitationTab,
  type StatusFilter,
  type VisitDateFilter,
} from "./lib";
import {
  InvitationStatus,
  VisitorCell,
  VisitWindow,
  statusMeta,
} from "./InvitationIndicators";
import { InvitationComposer } from "./InvitationComposerDrawer";
import { InvitationDetail } from "./InvitationDetailDrawer";
import { LoadingRows } from "./InvitationFeedback";

export function AccessWorkspace({
  relationship,
  partyName,
  partyEmail,
  siteId,
}: {
  relationship: WorkspaceRelationship;
  partyName: string;
  partyEmail?: string | null;
  siteId?: string | null;
}) {
  const [showComposer, setShowComposer] = useState(false);
  const [selectedInvitationId, setSelectedInvitationId] = useState<
    string | null
  >(null);
  const queryConfig = useMemo(
    () => ({
      tab: {
        defaultValue: "upcoming",
        deserialize: (value: string | null) =>
          value && ["all", "upcoming", "on_site", "past"].includes(value)
            ? value
            : "upcoming",
      },
      search: { defaultValue: "" },
      visitDate: {
        defaultValue: "all",
        deserialize: (value: string | null) =>
          value && ["all", "today", "week", "month"].includes(value)
            ? value
            : "all",
      },
      status: {
        defaultValue: "all",
        deserialize: (value: string | null) =>
          value &&
          (value === "all" ||
            Object.prototype.hasOwnProperty.call(statusMeta, value))
            ? value
            : "all",
      },
      page: { defaultValue: 1 },
    }),
    [],
  );
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: queryConfig,
    skipInitialSync: true,
  });
  const [tab, setTab] = useState<InvitationTab>(
    () => initializeFromUrl("tab") || "upcoming",
  );
  const [search, setSearch] = useState(() => initializeFromUrl("search") || "");
  const [visitDate, setVisitDate] = useState<VisitDateFilter>(
    () => initializeFromUrl("visitDate") || "all",
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    () => initializeFromUrl("status") || "all",
  );
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(() => initializeFromUrl("page"));
  useEffect(() => {
    syncToUrl({ tab, search, visitDate, status: statusFilter, page });
  }, [page, search, statusFilter, syncToUrl, tab, visitDate]);
  const siteTimezoneQuery = useInvitationSiteTimezone(
    siteId ?? relationship.site_id,
  );
  const siteTimezone = siteTimezoneQuery.data ?? null;
  const invitations = usePlaceInvitations(
    relationship.place.id,
    relationship.party.id,
  );
  const revokeInvitation = useRevokeInvitation();
  const items = useMemo(
    () => invitations.data?.items || [],
    [invitations.data?.items],
  );
  const closeInvitation = useCallback(() => setSelectedInvitationId(null), []);
  const buckets = useMemo(() => bucketInvitations(items), [items]);
  const filtered = useMemo(
    () =>
      filterInvitations(tab === "all" ? items : buckets[tab], {
        search,
        visitDate,
        status: statusFilter,
        siteTimezone,
      }),
    [buckets, items, search, siteTimezone, statusFilter, tab, visitDate],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const visible = filtered;
  const visibleRows = filtered.slice(pageStart, pageStart + PAGE_SIZE);
  const pageNumbers = Array.from(
    { length: totalPages },
    (_, index) => index + 1,
  ).slice(0, 5);
  const expandedList = useMemo(() => new Set(expanded), [expanded]);

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Invitation code copied");
    } catch {
      toast.error("Could not copy the invitation code");
    }
  }

  function toggleExpanded(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)]">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <button
            type="button"
            onClick={() => setShowComposer(true)}
            className="inline-flex items-center justify-center gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-action)] bg-[var(--vms-action)] px-4 py-2.5 text-sm font-semibold text-[var(--vms-on-action)] shadow-[var(--vms-shadow-raised)] transition hover:bg-[var(--vms-action-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Invite visitor
          </button>
        </div>

        <InvitationComposer
          isOpen={showComposer}
          onClose={() => setShowComposer(false)}
          siteId={siteId ?? relationship.site_id ?? null}
          siteTimezone={siteTimezone}
          timezoneLoading={siteTimezoneQuery.isPending}
          timezoneError={
            siteTimezoneQuery.isError
              ? parseApiError(siteTimezoneQuery.error).message
              : null
          }
          onRetryTimezone={() => void siteTimezoneQuery.refetch()}
          destinationPlaceId={relationship.place.id}
          destinationName={relationship.place.name}
          partyName={partyName}
          partyEmail={partyEmail}
          onCreated={() => setShowComposer(false)}
        />

        <div className="px-4 sm:px-5">
          <div
            role="tablist"
            aria-label="Invitation period"
            className="flex gap-1 overflow-x-auto border-b border-[var(--vms-line)]"
          >
            {(
              [
                ["all", "All"],
                ["upcoming", "Upcoming"],
                ["on_site", "On site"],
                ["past", "Past"],
              ] as const
            ).map(([value, label]) => {
              const active = tab === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTab(value);
                    setPage(1);
                  }}
                  className={cn(
                    "relative inline-flex min-h-11 shrink-0 items-center gap-1.5 px-3 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
                    active
                      ? "font-semibold text-[var(--vms-ink)]"
                      : "text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]",
                  )}
                >
                  {label}
                  <span className="text-xs font-medium text-[var(--vms-ink-muted)]">
                    ({buckets[value].length})
                  </span>
                  {active ? (
                    <span
                      aria-hidden
                      className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-[var(--vms-active-accent)]"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-5">
          <label className="relative flex min-h-11 flex-1 items-center sm:max-w-sm">
            <span className="sr-only">Search invitations</span>
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--vms-ink-muted)]"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search by invitation ID or visitor name"
              className={`${fieldControlClassName} pl-9 pr-3`}
            />
          </label>
          <label className="inline-flex items-center gap-2">
            <span className="sr-only">Visit date</span>
            <CalendarDays
              aria-hidden
              className="h-4 w-4 text-[var(--vms-ink-muted)]"
            />
            <select
              value={visitDate}
              onChange={(event) => {
                setVisitDate(event.target.value as VisitDateFilter);
                setPage(1);
              }}
              className={cn(fieldControlClassName, "w-auto min-w-32")}
            >
              <option value="all">Visit date</option>
              <option value="today">Today</option>
              <option value="week">Next 7 days</option>
              <option value="month">Next 30 days</option>
            </select>
          </label>
          <label className="inline-flex items-center gap-2">
            <span className="sr-only">Status</span>
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as StatusFilter);
                setPage(1);
              }}
              className={cn(fieldControlClassName, "w-auto min-w-32")}
            >
              <option value="all">All status</option>
              <option value="ready">Ready to use</option>
              <option value="expired">Expired</option>
              <option value="cancelled">Cancelled</option>
              <option value="revoked">Revoked</option>
            </select>
          </label>
        </div>

        <div className="px-4 pb-2 sm:px-5">
          {invitations.isError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] px-3 py-2.5 text-sm text-[var(--vms-danger)]"
            >
              <p>{parseApiError(invitations.error).message}</p>
              <button
                type="button"
                onClick={() => invitations.refetch()}
                className="font-semibold underline"
              >
                Retry
              </button>
            </div>
          ) : invitations.isPending ? (
            <LoadingRows />
          ) : visible.length === 0 ? (
            <EmptyInvitations
              tab={tab}
              onInvite={() => setShowComposer(true)}
            />
          ) : (
            <div
              role="region"
              aria-label="Invitations"
              tabIndex={0}
              className="overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)]"
            >
              <table className="w-full border-collapse text-left sm:min-w-[46rem]">
                <thead>
                  <tr className="border-b border-[var(--vms-line)] text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Invitation ID
                    </th>
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Visitor(s)
                    </th>
                    <th
                      scope="col"
                      className="hidden py-2.5 pr-3 font-semibold md:table-cell"
                    >
                      Visit window
                    </th>
                    <th
                      scope="col"
                      className="hidden py-2.5 pr-3 font-semibold md:table-cell"
                    >
                      Host
                    </th>
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="py-2.5 text-right font-semibold">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((invitation) => {
                    const grouped = invitation.guests.length > 1;
                    const isOpen = expandedList.has(invitation.id);
                    const primary = invitation.guests[0];
                    return (
                      <Fragment key={invitation.id}>
                        <tr className="border-b border-[var(--vms-line)] align-top transition hover:bg-[var(--vms-surface-subtle)]">
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-1.5">
                              {grouped ? (
                                <button
                                  type="button"
                                  onClick={() => toggleExpanded(invitation.id)}
                                  aria-expanded={isOpen}
                                  aria-label={`${isOpen ? "Collapse" : "Expand"} invitation ${invitation.code}`}
                                  className="grid h-6 w-6 shrink-0 place-items-center rounded text-[var(--vms-ink-muted)] transition hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                >
                                  <ChevronDown
                                    aria-hidden
                                    className={cn(
                                      "h-3.5 w-3.5 transition-transform",
                                      isOpen && "rotate-180",
                                    )}
                                  />
                                </button>
                              ) : (
                                <span aria-hidden className="w-6 shrink-0" />
                              )}
                              <span className="font-mono text-[13px] font-semibold text-[var(--vms-ink)]">
                                {invitation.code}
                              </span>
                              {grouped ? (
                                <span className="rounded-full bg-[var(--vms-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--vms-ink-muted)]">
                                  Group ({invitation.guests.length})
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <VisitorCell
                              invitation={invitation}
                              guestName={primary?.display_name_snapshot}
                              guestPhone={primary?.phone_snapshot}
                            />
                          </td>
                          <td className="hidden py-3 pr-3 md:table-cell">
                            <VisitWindow
                              from={invitation.valid_from}
                              to={invitation.valid_to}
                              siteTimezone={siteTimezone}
                            />
                          </td>
                          <td className="hidden py-3 pr-3 text-sm text-[var(--vms-ink)] md:table-cell">
                            {invitation.host_party?.display_name || partyName}
                          </td>
                          <td className="py-3 pr-3">
                            <InvitationStatus
                              status={invitation.status}
                              displayStatus={invitation.display_status}
                            />
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => copyCode(invitation.code)}
                                aria-label={`Copy invitation ${invitation.code}`}
                                className="grid h-8 w-8 place-items-center rounded-md text-[var(--vms-ink-muted)] transition hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                              >
                                <Copy aria-hidden className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedInvitationId(invitation.id)
                                }
                                aria-label={`Open invitation ${invitation.code}`}
                                className="grid h-8 w-8 place-items-center rounded-md text-[var(--vms-ink-muted)] transition hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                              >
                                <ArrowUpRight
                                  aria-hidden
                                  className="h-3.5 w-3.5"
                                />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {grouped && isOpen
                          ? invitation.guests.map((guest) => (
                              <tr
                                key={`${invitation.id}:${guest.id}`}
                                className="border-b border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]/40 align-top"
                              >
                                <td className="py-2.5 pr-3 pl-9">
                                  <span className="font-mono text-[12px] text-[var(--vms-ink-muted)]">
                                    {invitation.code}-{guest.suffix}
                                  </span>
                                </td>
                                <td className="py-2.5 pr-3">
                                  <VisitorCell
                                    guestName={guest.display_name_snapshot}
                                    guestPhone={guest.phone_snapshot}
                                    state={guest.state}
                                  />
                                </td>
                                <td className="hidden py-2.5 pr-3 md:table-cell">
                                  <VisitWindow
                                    from={invitation.valid_from}
                                    to={invitation.valid_to}
                                    siteTimezone={siteTimezone}
                                  />
                                </td>
                                <td className="hidden py-2.5 pr-3 text-sm text-[var(--vms-ink-muted)] md:table-cell">
                                  {invitation.host_party?.display_name ||
                                    partyName}
                                </td>
                                <td className="py-2.5 pr-3">
                                  <InvitationStatus
                                    status={invitation.status}
                                    displayStatus={invitation.display_status}
                                  />
                                </td>
                                <td />
                              </tr>
                            ))
                          : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--vms-line)] px-4 py-3 sm:px-5">
          <p className="text-xs text-[var(--vms-ink-muted)]">
            {visible.length
              ? `Showing ${pageStart + 1}–${pageStart + visibleRows.length} of ${visible.length} invitations`
              : "No invitations to show"}
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page === 1}
              aria-label="Previous page"
              className="grid h-8 w-8 place-items-center rounded-md border border-[var(--vms-line)] text-[var(--vms-ink-muted)] transition hover:bg-[var(--vms-surface-subtle)] disabled:opacity-40"
            >
              <ChevronLeft aria-hidden className="h-4 w-4" />
            </button>
            {pageNumbers.map((number) => (
              <button
                key={number}
                type="button"
                onClick={() => setPage(number)}
                aria-current={number === page ? "page" : undefined}
                className={cn(
                  "grid h-8 min-w-8 place-items-center rounded-md border px-2 text-xs font-semibold transition",
                  number === page
                    ? "border-[var(--vms-action)] bg-[var(--vms-action)] text-[var(--vms-on-action)]"
                    : "border-[var(--vms-line)] text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)]",
                )}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
              disabled={page >= totalPages}
              aria-label="Next page"
              className="grid h-8 w-8 place-items-center rounded-md border border-[var(--vms-line)] text-[var(--vms-ink-muted)] transition hover:bg-[var(--vms-surface-subtle)] disabled:opacity-40"
            >
              <ChevronRight aria-hidden className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {selectedInvitationId ? (
        <InvitationDetail
          invitationId={selectedInvitationId}
          siteTimezone={siteTimezone}
          timezoneError={
            siteTimezoneQuery.isError
              ? parseApiError(siteTimezoneQuery.error).message
              : null
          }
          onRetryTimezone={() => void siteTimezoneQuery.refetch()}
          onClose={closeInvitation}
          onRevoke={() => revokeInvitation.mutate(selectedInvitationId)}
          revoking={
            revokeInvitation.isPending &&
            revokeInvitation.variables === selectedInvitationId
          }
        />
      ) : null}
    </div>
  );
}

function EmptyInvitations({
  tab,
  onInvite,
}: {
  tab: InvitationTab;
  onInvite: () => void;
}) {
  const copy: Record<InvitationTab, { title: string; detail: string }> = {
    all: {
      title: "No invitations yet",
      detail: "Invitations you create for this Place will appear here.",
    },
    upcoming: {
      title: "No upcoming invitations",
      detail: "Invite a visitor and their invitation will appear here.",
    },
    on_site: {
      title: "Nobody is on site",
      detail: "Visitors appear here once they check in during their window.",
    },
    past: {
      title: "No past invitations",
      detail: "Invitations move here once their visit window closes.",
    },
  };
  return (
    <div className="flex flex-col items-center gap-2 py-12 text-center">
      <CalendarClock
        aria-hidden
        className="h-6 w-6 text-[var(--vms-ink-muted)]"
      />
      <p className="text-sm font-semibold text-[var(--vms-ink)]">
        {copy[tab].title}
      </p>
      <p className="max-w-sm text-xs leading-5 text-[var(--vms-ink-muted)]">
        {copy[tab].detail}
      </p>
      {tab === "upcoming" ? (
        <button
          type="button"
          onClick={onInvite}
          className="mt-1 text-xs font-semibold text-[var(--vms-ink)] underline underline-offset-4"
        >
          Invite your first visitor
        </button>
      ) : null}
    </div>
  );
}
