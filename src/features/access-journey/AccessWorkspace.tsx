"use client";

import { useConfirmAction } from "@/components/ui/useConfirmAction";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  KeyRound,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  Share2,
  UserRound,
  Users,
  XCircle,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { parseApiError } from "@/lib/error-utils";
import {
  formatDate,
  formatDateRange,
  formatDateTime as formatTimestamp,
  formatTime,
  formatWeekday,
  fromZonedDateTimeInputValue,
  toDateTimeInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import { FormDrawer, FormRecordSummary } from "@/components/ui/form/FormDrawer";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormSection } from "@/components/ui/form/FormSection";
import type { WorkspaceRelationship } from "@/types";
import {
  type CreateVisitAuthorizationInput,
  type VisitAuthorization,
  type VisitAuthorizationStatus,
} from "./api";
import { MAX_INVITATION_GUESTS, bucketInvitations, clampMaxUses } from "./lib";
import { VisitorJourneyPanel } from "./VisitorJourneyPanel";
import {
  useCreateInvitation,
  useInvitation,
  useInvitationCheckpoints,
  useInvitationCredentials,
  useInvitationSiteTimezone,
  usePlaceInvitations,
  useRevokeInvitation,
  useUpdateInvitation,
} from "./queries";

const statusMeta: Record<
  VisitAuthorizationStatus,
  { label: string; tone: StatusTone }
> = {
  ready: {
    label: "Ready to use",
    tone: "success",
  },
  expired: {
    label: "Expired",
    tone: "neutral",
  },
  cancelled: {
    label: "Cancelled",
    tone: "neutral",
  },
  revoked: {
    label: "Revoked",
    tone: "danger",
  },
};

const activeStatusMeta: { label: string; tone: StatusTone } = {
  label: "Active",
  tone: "info",
};

/**
 * The status to show a person. The server derives ``display_status`` so an
 * invitation somebody has already used reads "Active", and an elapsed window
 * reads "Expired", instead of the raw stored status.
 */
function statusPresentation(
  status: VisitAuthorizationStatus,
  displayStatus?: string | null,
) {
  const effective = displayStatus ?? status;
  if (effective === "active") return activeStatusMeta;
  return (
    statusMeta[effective as VisitAuthorizationStatus] ?? statusMeta[status]
  );
}

const PAGE_SIZE = 8;
type InvitationTab = "all" | "upcoming" | "on_site" | "past";
type VisitDateFilter = "all" | "today" | "week" | "month";
type StatusFilter = "all" | VisitAuthorizationStatus;

const dayLabel = (value: Date, timeZone?: string | null) =>
  `${formatWeekday(value, timeZone)}, ${formatDate(value, timeZone)}`;
const timeLabel = (value: Date, timeZone?: string | null) =>
  formatTime(value, timeZone);

function filterInvitations(
  items: VisitAuthorization[],
  {
    search,
    visitDate,
    status,
    siteTimezone,
  }: {
    search: string;
    visitDate: VisitDateFilter;
    status: StatusFilter;
    siteTimezone?: string | null;
  },
) {
  const needle = search.trim().toLowerCase();
  const now = new Date();
  const nowDay = siteTimezone
    ? toZonedDateTimeInputValue(now, siteTimezone).slice(0, 10)
    : toDateTimeInputValue(now).slice(0, 10);
  const [year, month, day] = nowDay.split("-").map(Number);
  const horizonDay =
    visitDate === "today"
      ? nowDay
      : new Date(
          Date.UTC(
            year,
            month - 1,
            day + (visitDate === "week" ? 7 : visitDate === "month" ? 30 : 0),
          ),
        )
          .toISOString()
          .slice(0, 10);
  return items.filter((invitation) => {
    if (status !== "all" && invitation.status !== status) return false;
    if (visitDate !== "all") {
      const startDay = siteTimezone
        ? toZonedDateTimeInputValue(invitation.valid_from, siteTimezone).slice(
            0,
            10,
          )
        : toDateTimeInputValue(invitation.valid_from).slice(0, 10);
      if (visitDate === "today" && startDay !== nowDay) return false;
      if (visitDate !== "today" && startDay > horizonDay) return false;
    }
    if (!needle) return true;
    return [
      invitation.code,
      invitation.purpose ?? "",
      invitation.host_party?.display_name ?? "",
      ...invitation.guests.map(
        (guest) =>
          `${guest.display_name_snapshot} ${guest.phone_snapshot ?? ""} ${guest.email_snapshot ?? ""} ${invitation.code}-${guest.suffix} ${guest.suffix}`,
      ),
    ]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
}

function InvitationStatus({
  status,
  displayStatus,
}: {
  status: VisitAuthorizationStatus;
  displayStatus?: string | null;
}) {
  const meta = statusPresentation(status, displayStatus);
  return (
    <StatusBadge
      tone={meta.tone}
      icon={<span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />}
    >
      {meta.label}
    </StatusBadge>
  );
}

function VisitWindow({
  from,
  to,
  siteTimezone,
}: {
  from: string;
  to: string;
  siteTimezone: string | null;
}) {
  const start = new Date(from);
  const end = new Date(to);
  const hours = Math.max(
    1,
    Math.round((end.getTime() - start.getTime()) / 3_600_000),
  );
  return (
    <div className="text-xs leading-5 text-[var(--vms-ink-muted)]">
      <p className="flex items-center gap-1.5 font-medium text-[var(--vms-ink)]">
        <CalendarClock aria-hidden className="h-3.5 w-3.5" />
        {dayLabel(start, siteTimezone)}
      </p>
      <p className="mt-0.5">
        {timeLabel(start, siteTimezone)} – {timeLabel(end, siteTimezone)} ({hours}h)
      </p>
    </div>
  );
}

function VisitorCell({
  invitation,
  guestName,
  guestPhone,
  state,
}: {
  invitation?: VisitAuthorization;
  guestName?: string;
  guestPhone?: string | null;
  state?: string;
}) {
  const guests = invitation?.guests ?? [];
  const grouped = guests.length > 1;
  const name = grouped
    ? `${guests.length} visitors`
    : guestName || guests[0]?.display_name_snapshot || "Visitor";
  const detail = grouped
    ? guests.map((guest) => guest.display_name_snapshot).join(", ")
    : guestPhone || guests[0]?.phone_snapshot || "";
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden className="flex shrink-0 -space-x-2">
        {(grouped ? guests.slice(0, 2) : [undefined]).map((guest, index) => (
          <Avatar
            key={guest?.id ?? index}
            name={guest?.display_name_snapshot ?? guestName ?? "Visitor"}
            size="sm"
            tone={index === 0 ? "coral" : "ink"}
            decorative
            className="ring-2 ring-[var(--vms-surface)]"
          />
        ))}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-[var(--vms-ink)]">
          {name}
        </p>
        {detail ? (
          <p className="truncate text-xs text-[var(--vms-ink-muted)]">
            {detail}
          </p>
        ) : null}
        {state === "checked_in" ? (
          <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-[color-mix(in_srgb,var(--vms-success)_35%,white)] bg-[var(--vms-success-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--vms-success)]">
            Checked in
          </span>
        ) : null}
      </div>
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
          (value === "all" || Object.prototype.hasOwnProperty.call(statusMeta, value))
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
  const [search, setSearch] = useState(
    () => initializeFromUrl("search") || "",
  );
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
            <div className="overflow-x-auto">
              <table className="w-full min-w-[46rem] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--vms-line)] text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Invitation ID
                    </th>
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Visitor(s)
                    </th>
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Visit window
                    </th>
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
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
                          <td className="py-3 pr-3">
                            <VisitWindow
                              from={invitation.valid_from}
                              to={invitation.valid_to}
                              siteTimezone={siteTimezone}
                            />
                          </td>
                          <td className="py-3 pr-3 text-sm text-[var(--vms-ink)]">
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
                                <td className="py-2.5 pr-3">
                                  <VisitWindow
                                    from={invitation.valid_from}
                                    to={invitation.valid_to}
                                    siteTimezone={siteTimezone}
                                  />
                                </td>
                                <td className="py-2.5 pr-3 text-sm text-[var(--vms-ink-muted)]">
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

function InvitationComposer({
  isOpen,
  onClose,
  siteId,
  siteTimezone,
  timezoneLoading,
  timezoneError,
  onRetryTimezone,
  destinationPlaceId,
  destinationName,
  partyName,
  partyEmail,
  onCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  siteId: string | null;
  siteTimezone: string | null;
  timezoneLoading: boolean;
  timezoneError: string | null;
  onRetryTimezone: () => void;
  destinationPlaceId: string;
  destinationName: string;
  partyName: string;
  partyEmail?: string | null;
  onCreated: () => void | Promise<void>;
}) {
  const [guests, setGuests] = useState<GuestDraft[]>([createGuestDraft()]);
  const [purpose, setPurpose] = useState("");
  const [maxUses, setMaxUses] = useState("1");
  const [validFrom, setValidFrom] = useState("");
  const [validTo, setValidTo] = useState("");
  const [windowTouched, setWindowTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invalidGuestIds, setInvalidGuestIds] = useState<string[]>([]);
  const createInvitation = useCreateInvitation({
    onSuccess: async () => {
      toast.success("Invitation submitted");
      setGuests([createGuestDraft()]);
      setPurpose("");
      setMaxUses("1");
      setInvalidGuestIds([]);
      setError(null);
      await onCreated();
    },
    onError: (mutationError) => setError(parseApiError(mutationError).message),
  });

  useEffect(() => {
    if (!isOpen) {
      setWindowTouched(false);
      return;
    }
    if (!siteTimezone || windowTouched) return;
    const now = new Date();
    setValidFrom(toZonedDateTimeInputValue(now, siteTimezone));
    setValidTo(
      toZonedDateTimeInputValue(
        new Date(now.getTime() + 4 * 60 * 60 * 1000),
        siteTimezone,
      ),
    );
  }, [isOpen, siteTimezone, windowTouched]);

  let windowStart: Date | null = null;
  let windowEnd: Date | null = null;
  if (siteTimezone) {
    try {
      windowStart = fromZonedDateTimeInputValue(validFrom, siteTimezone);
      windowEnd = fromZonedDateTimeInputValue(validTo, siteTimezone);
    } catch {
      windowStart = null;
      windowEnd = null;
    }
  }
  const windowHours =
    windowStart && windowEnd && windowEnd > windowStart
      ? Math.round(
          ((windowEnd.getTime() - windowStart.getTime()) / 3_600_000) * 10,
        ) / 10
      : null;

  function applyWindow(hours: number, dayOffset = 0) {
    if (!siteTimezone) return;
    let base: Date;
    let end: Date;
    if (dayOffset > 0) {
      const siteNow = toZonedDateTimeInputValue(new Date(), siteTimezone);
      const [year, month, day] = siteNow.slice(0, 10).split("-").map(Number);
      const nextDay = new Date(Date.UTC(year, month - 1, day + dayOffset))
        .toISOString()
        .slice(0, 10);
      base = fromZonedDateTimeInputValue(`${nextDay}T09:00`, siteTimezone);
      end = fromZonedDateTimeInputValue(`${nextDay}T20:00`, siteTimezone);
    } else {
      const siteNow = toZonedDateTimeInputValue(new Date(), siteTimezone);
      const [date, time] = siteNow.split("T");
      const [hour, minute] = time.split(":").map(Number);
      const roundedMinute = Math.floor(minute / 15) * 15;
      base = fromZonedDateTimeInputValue(
        `${date}T${String(hour).padStart(2, "0")}:${String(roundedMinute).padStart(2, "0")}`,
        siteTimezone,
      );
      end = new Date(base.getTime() + hours * 3_600_000);
    }
    setWindowTouched(true);
    setValidFrom(toZonedDateTimeInputValue(base, siteTimezone));
    setValidTo(
      toZonedDateTimeInputValue(end, siteTimezone),
    );
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!siteId) {
      setError(
        "This workspace is missing its Site reference. Reload the workspace and try again.",
      );
      return;
    }
    if (!siteTimezone) {
      setError("The Site time zone is unavailable. Retry before submitting.");
      return;
    }
    const missingGuest = guests.findIndex(
      (guest) => !guest.display_name.trim(),
    );
    if (missingGuest !== -1) {
      setInvalidGuestIds(
        guests
          .filter((guest) => !guest.display_name.trim())
          .map((guest) => guest.id),
      );
      setError(`Enter visitor ${missingGuest + 1}’s name.`);
      return;
    }
    setInvalidGuestIds([]);
    let start: Date;
    let end: Date;
    try {
      start = fromZonedDateTimeInputValue(validFrom, siteTimezone);
      end = fromZonedDateTimeInputValue(validTo, siteTimezone);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Choose a valid access window.",
      );
      return;
    }
    if (end <= start) {
      setError("The access window must end after it starts.");
      return;
    }
    const input: CreateVisitAuthorizationInput = {
      site_id: siteId,
      destination_place_id: destinationPlaceId,
      valid_from: start.toISOString(),
      valid_to: end.toISOString(),
      max_uses: clampMaxUses(maxUses),
      purpose: purpose.trim() || null,
      guests: guests.map((guest) => ({
        display_name: guest.display_name.trim(),
        email: guest.email.trim() || undefined,
        phone: guest.phone.trim() || undefined,
      })),
    };
    createInvitation.mutate(input);
  }

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Create invitation"
      description={`Invite visitors to ${destinationName}.`}
      onSubmit={submit}
      submitLabel="Submit invitation"
      isSubmitting={createInvitation.isPending}
      canSubmit={Boolean(siteId && siteTimezone && !timezoneLoading)}
      size="lg"
      footerNote={
        siteId
          ? `${guests.length} ${guests.length === 1 ? "visitor" : "visitors"}${
              windowHours
                ? ` · ${windowHours} hour${windowHours === 1 ? "" : "s"} of access`
                : ""
            }`
          : "This workspace is missing its Site reference"
      }
      error={timezoneError ? `Site time zone unavailable: ${timezoneError}` : error}
    >
      {!siteId ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[var(--vms-radius-control)] border border-[var(--vms-warning)] bg-[var(--vms-warning-subtle)] px-3 py-2.5 text-sm text-[var(--vms-warning)]"
        >
          <ShieldAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="min-w-0 flex-1">
            This workspace is missing its Site reference, so the invitation
            cannot be submitted. Reload the workspace and try again.
          </p>
        </div>
      ) : null}
      <FormRecordSummary
        title={destinationName}
        meta={`Hosted by ${partyName}`}
        trailing={
          partyEmail ? (
            <span className="min-w-0 truncate text-xs text-[var(--vms-ink-muted)]">
              {partyEmail}
            </span>
          ) : undefined
        }
      />

      <FormSection
        title="Visit window"
        description="Everything the checkpoint operator needs to honour this invitation."
      >
        <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
          {siteTimezone
            ? `Times use the Site time zone (${siteTimezone}).`
            : timezoneLoading
              ? "Loading the Site time zone before setting this visit window."
              : "The Site time zone is unavailable; retry before setting this visit window."}
        </p>
        {timezoneError ? (
          <div className="flex items-center gap-3 text-xs text-[var(--vms-danger)]">
            <span>{timezoneError}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onRetryTimezone}
            >
              Retry time zone
            </Button>
          </div>
        ) : null}
        <Field
          id="invitation-purpose"
          label="Purpose"
          hint="Shown on the invitation and at the gate."
        >
          {(control) => (
            <input
              {...control}
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
              placeholder="Visit, delivery, meeting…"
              className={fieldControlClassName}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="invitation-valid-from" label="Access starts" required>
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                value={validFrom}
                onChange={(event) => {
                  setWindowTouched(true);
                  setValidFrom(event.target.value);
                }}
                disabled={!siteTimezone || timezoneLoading}
                className={fieldControlClassName}
              />
            )}
          </Field>
          <Field id="invitation-valid-to" label="Access ends" required>
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                value={validTo}
                onChange={(event) => {
                  setWindowTouched(true);
                  setValidTo(event.target.value);
                }}
                disabled={!siteTimezone || timezoneLoading}
                className={fieldControlClassName}
              />
            )}
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--vms-ink-muted)]">
            Quick fill
          </span>
          {[
            { label: "Next 4 hours", hours: 4, offset: 0 },
            { label: "Next 8 hours", hours: 8, offset: 0 },
            { label: "Tomorrow, 9am–8pm", hours: 11, offset: 1 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={!siteTimezone || timezoneLoading}
              onClick={() => applyWindow(preset.hours, preset.offset)}
              className="inline-flex min-h-11 items-center rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-3 text-xs font-semibold text-[var(--vms-ink)] transition hover:border-[var(--vms-line-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
            >
              {preset.label}
            </button>
          ))}
        </div>
        <Field
          id="invitation-max-uses"
          label="Maximum entries"
          hint="How many times the visitor may pass through a checkpoint."
        >
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              step={1}
              min={1}
              max={100}
              value={maxUses}
              onChange={(event) => setMaxUses(event.target.value)}
              onBlur={() => setMaxUses(String(clampMaxUses(maxUses)))}
              className={fieldControlClassName}
            />
          )}
        </Field>
      </FormSection>

      <FormSection
        title="Visitors"
        description={`Everyone covered by this invitation. Up to ${MAX_INVITATION_GUESTS} visitors.`}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[var(--vms-ink-muted)]">
            {guests.length} of {MAX_INVITATION_GUESTS} added
          </p>
          <button
            type="button"
            disabled={guests.length >= MAX_INVITATION_GUESTS}
            onClick={() =>
              setGuests((current) => [...current, createGuestDraft()])
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-xs font-semibold text-[var(--vms-ink)] transition hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Add another guest
          </button>
        </div>
        <div className="space-y-3">
          {guests.map((guest, index) => {
            const invalid = invalidGuestIds.includes(guest.id);
            return (
              <div
                key={guest.id}
                className={`rounded-[var(--vms-radius-control)] border bg-[var(--vms-surface)] p-3 ${
                  invalid
                    ? "border-[var(--vms-danger)]"
                    : "border-[var(--vms-line)]"
                }`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="grid h-6 w-6 place-items-center rounded-full bg-[var(--vms-surface-subtle)] text-[11px] font-semibold text-[var(--vms-ink)]"
                    >
                      {index + 1}
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                      Guest {index + 1}
                    </span>
                  </div>
                  {guests.length > 1 ? (
                    <button
                      type="button"
                      aria-label={`Remove guest ${index + 1}`}
                      onClick={() =>
                        setGuests((current) =>
                          current.filter((item) => item.id !== guest.id),
                        )
                      }
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--vms-radius-control)] px-2 text-xs font-semibold text-[var(--vms-danger)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field
                    id={`invitation-guest-${guest.id}-name`}
                    label={
                      index === 0
                        ? "Visitor name"
                        : `Additional visitor ${index} name`
                    }
                    required
                    error={invalid ? "Enter this visitor's name." : undefined}
                  >
                    {(control) => (
                      <input
                        {...control}
                        value={guest.display_name}
                        onChange={(event) => {
                          updateGuest(
                            setGuests,
                            guest.id,
                            "display_name",
                            event.target.value,
                          );
                          if (event.target.value.trim()) {
                            setInvalidGuestIds((current) =>
                              current.filter((id) => id !== guest.id),
                            );
                            setError(null);
                          }
                        }}
                        placeholder="Full name"
                        autoComplete="name"
                        className={fieldControlClassName}
                      />
                    )}
                  </Field>
                  <Field
                    id={`invitation-guest-${guest.id}-email`}
                    label={
                      index === 0
                        ? "Email"
                        : `Additional visitor ${index} email`
                    }
                  >
                    {(control) => (
                      <input
                        {...control}
                        type="email"
                        value={guest.email}
                        onChange={(event) =>
                          updateGuest(
                            setGuests,
                            guest.id,
                            "email",
                            event.target.value,
                          )
                        }
                        placeholder="Optional"
                        autoComplete="email"
                        className={fieldControlClassName}
                      />
                    )}
                  </Field>
                  <Field
                    id={`invitation-guest-${guest.id}-phone`}
                    label={
                      index === 0
                        ? "Phone"
                        : `Additional visitor ${index} phone`
                    }
                  >
                    {(control) => (
                      <input
                        {...control}
                        type="tel"
                        value={guest.phone}
                        onChange={(event) =>
                          updateGuest(
                            setGuests,
                            guest.id,
                            "phone",
                            event.target.value,
                          )
                        }
                        placeholder="Optional"
                        autoComplete="tel"
                        className={fieldControlClassName}
                      />
                    )}
                  </Field>
                </div>
              </div>
            );
          })}
        </div>
      </FormSection>
    </FormDrawer>
  );
}

interface GuestDraft {
  id: string;
  display_name: string;
  email: string;
  phone: string;
}

function createGuestDraft(): GuestDraft {
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `guest-${Date.now()}-${Math.random()}`,
    display_name: "",
    email: "",
    phone: "",
  };
}

function updateGuest(
  setGuests: React.Dispatch<React.SetStateAction<GuestDraft[]>>,
  guestId: string,
  field: "display_name" | "email" | "phone",
  value: string,
) {
  setGuests((current) =>
    current.map((guest) =>
      guest.id === guestId ? { ...guest, [field]: value } : guest,
    ),
  );
}

function InvitationRow({
  invitation,
  cancelling,
  onCopy,
  onOpen,
  onCancel,
}: {
  invitation: VisitAuthorization;
  cancelling: boolean;
  onCopy: () => void;
  onOpen: () => void;
  onCancel: () => void;
}) {
  const status = statusPresentation(
    invitation.status,
    invitation.display_status,
  );
  const cancellable =
    invitation.status === "ready";
  return (
    <article className="grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate font-semibold">
            {invitation.guests
              .map((guest) => guest.display_name_snapshot)
              .join(", ")}
          </h3>
          <StatusBadge tone={status.tone} className="min-h-5 px-2 text-[10px]">
            {status.label}
          </StatusBadge>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-500 ">
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5" />
            {formatDateRange(invitation.valid_from, invitation.valid_to)}
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {invitation.uses_count}
            {invitation.max_uses ? ` / ${invitation.max_uses}` : ""} entries
          </span>
          {invitation.purpose ? <span>{invitation.purpose}</span> : null}
        </div>
        <p className="mt-3 font-mono text-sm font-semibold tracking-[0.08em]">
          {invitation.code}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold shadow-sm hover:bg-zinc-50   "
        >
          View details
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold shadow-sm hover:bg-zinc-50   "
        >
          <Copy className="h-3.5 w-3.5" />
          Copy code
        </button>
        {cancellable ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={cancelling}
            className="rounded-lg border border-[var(--vms-danger)] px-3 py-2 text-xs font-semibold text-[var(--vms-danger)] hover:bg-[var(--vms-danger-subtle)] disabled:opacity-50   "
          >
            {cancelling ? "Cancelling…" : "Cancel"}
          </button>
        ) : null}
      </div>
    </article>
  );
}

function InvitationDetail({
  invitationId,
  siteTimezone,
  timezoneError,
  onRetryTimezone,
  onClose,
  onRevoke,
  revoking,
}: {
  invitationId: string;
  siteTimezone: string | null;
  timezoneError: string | null;
  onRetryTimezone: () => void;
  onClose: () => void;
  onRevoke: () => void;
  revoking: boolean;
}) {
  const { confirmAction, confirmationDialog } = useConfirmAction();
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const invitation = useInvitation(invitationId);
  const checkpointEvents = useInvitationCheckpoints(invitationId);
  const guestCredentials = useInvitationCredentials(invitationId);
  const update = useUpdateInvitation(invitationId);
  const data = invitation.data;
  const status = data
    ? statusPresentation(data.status, data.display_status)
    : null;
  // Owners may change an invitation until a visitor has used it.
  const canEdit =
    !!data &&
    data.status === "ready" &&
    data.uses_count === 0 &&
    (data.display_status ?? data.status) !== "active";
  const canRevoke =
    !!data &&
    data.status === "ready" &&
    ["ready", "active"].includes(data.display_status ?? data.status);
  const hasVisitorOnSite =
    data?.guests.some(
      (guest) => guest.state === "checked_in" || guest.state === "entry_in_progress",
    ) ?? false;

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (dialogRef.current?.closest("[inert]")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute("hidden"));
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [onClose]);

  async function shareInvitation() {
    if (!data) return;
    const text = [
      `Visitor invitation for ${data.destination_place.name}`,
      `Code: ${data.code}`,
      `Valid: ${formatDateRange(data.valid_from, data.valid_to, siteTimezone)}`,
    ].join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title: "Visitor invitation", text });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success("Invitation details copied");
      }
    } catch {
      toast.error("Could not share the invitation");
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-6"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="invitation-detail-title"
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-zinc-200 bg-white shadow-2xl   sm:max-w-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 ">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500 ">
              Visitor invitation
            </p>
            <h2
              id="invitation-detail-title"
              className="mt-1 text-lg font-semibold"
            >
              {data
                ? data.guests
                    .map((guest) => guest.display_name_snapshot)
                    .join(", ")
                : "Loading invitation"}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close invitation details"
            className="grid h-9 w-9 place-items-center rounded-full border border-zinc-200 text-zinc-500 hover:bg-zinc-50   "
          >
            <XCircle className="h-4 w-4" />
          </button>
        </div>

        {invitation.isError ? (
          <div className="p-5">
            <ErrorState
              message={parseApiError(invitation.error).message}
              onRetry={() => invitation.refetch()}
            />
          </div>
        ) : invitation.isPending || !data ? (
          <LoadingRows />
        ) : (
          <div className="space-y-5 p-5">
            <div className="flex flex-wrap items-center gap-2">
              {status ? (
                <StatusBadge tone={status.tone}>
                  {status.label}
                </StatusBadge>
              ) : null}
              <span className="text-xs text-zinc-500 ">
                Issued {formatTimestamp(data.requested_at)}
              </span>
            </div>
            {data.status === "revoked" && hasVisitorOnSite ? (
              <div
                role="status"
                className="rounded-lg border border-[color-mix(in_srgb,var(--vms-warning)_35%,transparent)] bg-[var(--vms-warning-subtle)] px-3 py-2.5 text-sm text-[var(--vms-ink)]"
              >
                Access is revoked. A visitor already on site remains checked in until an exit is recorded.
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
              <div className="space-y-4">
                <DetailLine
                  icon={MapPin}
                  label="Destination"
                  value={`${data.destination_place.name}${
                    data.destination_place.address
                      ? ` · ${data.destination_place.address}`
                      : ""
                  }`}
                />
                <DetailLine
                  icon={CalendarClock}
                  label="Access window"
                  value={formatDateRange(
                    data.valid_from,
                    data.valid_to,
                    siteTimezone,
                  )}
                />
                <DetailLine
                  icon={CheckCircle2}
                  label="Entry allowance"
                  value={`${data.uses_count} used${
                    data.max_uses ? ` of ${data.max_uses}` : " · unlimited"
                  }`}
                />
                <DetailLine
                  icon={UserRound}
                  label="Host"
                  value={data.host_party.display_name}
                />
                {data.purpose ? (
                  <DetailLine
                    icon={KeyRound}
                    label="Purpose"
                    value={data.purpose}
                  />
                ) : null}
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-center  ">
                <div className="mx-auto grid h-36 w-36 place-items-center rounded-lg bg-white p-3 shadow-sm">
                  <QRCodeSVG
                    value={data.qr_code_url || data.code}
                    size={120}
                    level="M"
                  />
                </div>
                <p className="mt-3 break-all font-mono text-sm font-semibold tracking-[0.08em]">
                  {data.code}
                </p>
                <p className="mt-1 text-[11px] text-zinc-500 ">
                  Human-readable invitation reference
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold">Guests</h3>
              <div className="mt-2 divide-y divide-zinc-200 rounded-lg border border-zinc-200  ">
                {data.guests.map((guest) => (
                  <div
                    key={guest.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium">
                        {guest.display_name_snapshot}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500 ">
                        {guest.email_snapshot ||
                          guest.phone_snapshot ||
                          "No contact provided"}
                      </p>
                    </div>
                    <span className="rounded bg-zinc-100 px-2 py-1 font-mono text-[10px] text-zinc-600  ">
                      {guest.suffix}
                    </span>
                    {guestCredentials.data?.find(
                      (credential) => credential.guest_id === guest.id,
                    ) ? (
                      <QRCodeSVG
                        value={
                          guestCredentials.data.find(
                            (credential) => credential.guest_id === guest.id,
                          )?.credential || data.code
                        }
                        size={56}
                        level="M"
                        aria-label={`Secure access QR for ${guest.display_name_snapshot}`}
                      />
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            <section aria-labelledby="visitor-journey-title">
              <h3 id="visitor-journey-title" className="text-sm font-semibold">
                Visitor journey
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 ">
                Every scan recorded for each visitor. Pick a visitor to follow
                their check-ins and check-outs.
              </p>
              <div className="mt-3">
                <VisitorJourneyPanel
                  guests={data.guests}
                  events={checkpointEvents.data?.items || []}
                  timeZone={siteTimezone}
                  loading={checkpointEvents.isPending}
                  error={
                    checkpointEvents.isError
                      ? parseApiError(checkpointEvents.error).message
                      : null
                  }
                  onRetry={() => checkpointEvents.refetch()}
                  showRoute={false}
                />
              </div>
            </section>

            {canEdit ? (
              <InvitationEditForm
                invitation={data}
                siteTimezone={siteTimezone}
                timezoneError={timezoneError}
                onRetryTimezone={onRetryTimezone}
                saving={update.isPending}
                onSave={(body) => update.mutate(body)}
              />
            ) : null}

            <div className="flex flex-col-reverse gap-2 border-t border-zinc-200 pt-4  sm:flex-row sm:justify-end">
              {canRevoke ? (
                <button
                  type="button"
                  onClick={() =>
                    confirmAction({
                      title: "Revoke invitation?",
                      description: hasVisitorOnSite
                        ? "Future access will be blocked. A visitor already on site remains checked in until an exit is recorded."
                        : "This invitation will no longer grant visitor access.",
                      confirmLabel: "Revoke invitation",
                      onConfirm: onRevoke,
                    })
                  }
                  disabled={revoking}
                  className="rounded-lg border border-[var(--vms-danger)] px-3 py-2 text-sm font-semibold text-[var(--vms-danger)] hover:bg-[var(--vms-danger-subtle)] disabled:opacity-50   "
                >
                  {revoking ? "Revoking…" : "Revoke invitation"}
                </button>
              ) : null}
              <button
                type="button"
                onClick={shareInvitation}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--vms-action)] px-4 py-2 text-sm font-semibold text-white"
              >
                <Share2 className="h-4 w-4" />
                Share invitation
              </button>
            </div>
          </div>
        )}
      </section>
      {confirmationDialog}
    </div>
  );
}

function InvitationEditForm({
  invitation,
  siteTimezone,
  timezoneError,
  onRetryTimezone,
  saving,
  onSave,
}: {
  invitation: VisitAuthorization;
  siteTimezone: string | null;
  timezoneError: string | null;
  onRetryTimezone: () => void;
  saving: boolean;
  onSave: (body: {
    valid_from: string;
    valid_to: string;
    max_uses: number;
    purpose: string | null;
  }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [validFrom, setValidFrom] = useState("");
  const [validTo, setValidTo] = useState("");
  const [maxUses, setMaxUses] = useState(String(invitation.max_uses ?? 1));
  const [purpose, setPurpose] = useState(invitation.purpose ?? "");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!siteTimezone) return;
    setValidFrom(toZonedDateTimeInputValue(invitation.valid_from, siteTimezone));
    setValidTo(toZonedDateTimeInputValue(invitation.valid_to, siteTimezone));
  }, [invitation.id, invitation.valid_from, invitation.valid_to, siteTimezone]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!siteTimezone) {
      setError("The Site time zone is unavailable. Retry the workspace before editing.");
      return;
    }
    let start: Date;
    let end: Date;
    try {
      start = fromZonedDateTimeInputValue(validFrom, siteTimezone);
      end = fromZonedDateTimeInputValue(validTo, siteTimezone);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Choose a valid access window.",
      );
      return;
    }
    if (end <= start) {
      setError("The access window must end after it starts.");
      return;
    }
    setError(null);
    onSave({
      valid_from: start.toISOString(),
      valid_to: end.toISOString(),
      max_uses: clampMaxUses(maxUses),
      purpose: purpose.trim() || null,
    });
  }

  if (!open) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg border border-[var(--vms-line-strong)] px-3 py-2 text-sm font-semibold text-[var(--vms-ink)] hover:bg-[var(--vms-surface-subtle)]"
        >
          Edit invitation
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-xl border border-[var(--vms-line)] p-4"
    >
      <h3 className="text-sm font-semibold">Edit invitation</h3>
      <p className="text-xs text-[var(--vms-ink-muted)]">
        An invitation can be changed until a visitor checks in.
      </p>
      <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
        {siteTimezone
          ? `Times use the Site time zone (${siteTimezone}).`
          : "Loading the Site time zone before access can be changed."}
      </p>
      {timezoneError ? (
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--vms-danger)]">
          <span>{timezoneError}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onRetryTimezone}
          >
            Retry time zone
          </Button>
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="edit-invitation-valid-from" label="Access starts" required>
          {(control) => (
            <input
              {...control}
              type="datetime-local"
              value={validFrom}
              onChange={(event) => setValidFrom(event.target.value)}
              className={fieldControlClassName}
              disabled={!siteTimezone || saving}
            />
          )}
        </Field>
        <Field id="edit-invitation-valid-to" label="Access ends" required>
          {(control) => (
            <input
              {...control}
              type="datetime-local"
              value={validTo}
              onChange={(event) => setValidTo(event.target.value)}
              className={fieldControlClassName}
              disabled={!siteTimezone || saving}
            />
          )}
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="edit-invitation-max-uses" label="Maximum entries">
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              value={maxUses}
              onChange={(event) => setMaxUses(event.target.value)}
              onBlur={() => setMaxUses(String(clampMaxUses(maxUses)))}
              className={fieldControlClassName}
            />
          )}
        </Field>
        <Field id="edit-invitation-purpose" label="Purpose">
          {(control) => (
            <input
              {...control}
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
              className={fieldControlClassName}
            />
          )}
        </Field>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-[var(--vms-danger)]">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(false)}
          disabled={saving}
          className="min-h-11"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={saving || !siteTimezone}
          className="min-h-11"
          isLoading={saving}
        >
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

function DetailLine({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-zinc-100 text-zinc-500  ">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <p className="text-xs font-medium text-zinc-500 ">{label}</p>
        <p className="mt-0.5 text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="p-6">
      <div className="flex items-start gap-3 rounded-lg border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-4 text-sm text-[var(--vms-danger)]   ">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="flex-1">
          <p className="font-semibold">Invitations unavailable</p>
          <p className="mt-1">{message}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 font-semibold underline"
          >
            Retry
          </button>
        </div>
      </div>
    </div>
  );
}

function LoadingRows() {
  return (
    <div className="space-y-3 p-5" role="status">
      <span className="sr-only">Loading invitations</span>
      {[0, 1].map((item) => (
        <div
          key={item}
          className="h-24 animate-pulse rounded-lg bg-zinc-100 "
        />
      ))}
    </div>
  );
}
