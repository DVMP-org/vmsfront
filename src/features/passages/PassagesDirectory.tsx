"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  LogIn,
  LogOut,
  Search,
  ShieldCheck,
  UsersRound,
  X,
} from "lucide-react";
import { formatDistanceStrict } from "date-fns/formatDistanceStrict";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { useSiteAccess } from "@/features/context/use-site-access";
import { useAppStore } from "@/store/app-store";
import { parseApiError } from "@/lib/error-utils";
import { cn } from "@/lib/utils";
import {
  type AccessEventFilters,
  type Passage,
} from "@/features/checkpoints/api";
import { formatDateTime, formatTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { useMovementQueries } from "./queries";
import "./passages.css";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

function readable(value?: string | null) {
  return humanize(value || "unknown");
}

function initials(value?: string | null) {
  return (
    (value || "Unknown credential")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

function journeyKey(event: Passage) {
  return (
    event.visit_authorization_id ||
    event.party_id ||
    event.subject_site_employee_id ||
    `${event.person_name || "unknown"}:${event.occurred_at}`
  );
}

function movementLabel(event: Passage) {
  return event.direction === "entry" ? "Check in" : "Check out";
}

function outcomeVariant(event: Passage) {
  return event.outcome === "allowed" ? "success" : "danger";
}

function stateLabel(event: Passage) {
  return event.state_after || event.state_before || "unknown";
}

function movementTone(event: Passage) {
  if (event.outcome !== "allowed") return "danger";
  const state = stateLabel(event);
  if (state.includes("checked_in")) return "success";
  if (state.includes("out")) return "neutral";
  return "warning";
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="movement-filter">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );
}

function JourneyProgress({
  events,
  timeZone,
}: {
  events: Passage[];
  timeZone?: string | null;
}) {
  return (
    <div className="movement-progress">
      <p>Movement progress ({events.length} checkpoints)</p>
      <ol>
        {events.map((event, index) => (
          <li key={event.id}>
            <span
              className={cn(
                "movement-progress-node",
                event.outcome !== "allowed" && "is-denied",
              )}
              aria-hidden="true"
            >
              {event.outcome === "allowed" ? <Check /> : <X />}
            </span>
            <strong>{event.gate_name || "Checkpoint"}</strong>
            <time dateTime={event.occurred_at}>
              {formatTime(event.occurred_at, timeZone)}
            </time>
            <Badge variant={movementTone(event)}>
              {readable(stateLabel(event))}
            </Badge>
            {index < events.length - 1 ? (
              <span className="movement-progress-line" aria-hidden="true" />
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

function MovementDetails({
  event,
  journey,
  timeZone,
  onClose,
}: {
  event: Passage;
  journey: Passage[];
  timeZone?: string | null;
  onClose: () => void;
}) {
  const duration =
    journey.length > 1
      ? formatDistanceStrict(
          new Date(journey[0].occurred_at),
          new Date(journey.at(-1)!.occurred_at),
        )
      : "Single checkpoint";

  return (
    <Drawer
      isOpen
      onClose={onClose}
      title="Movement details"
      description="Access decision and recorded movement details."
      eyebrow="Access history"
      className="sm:max-w-xl"
      contentClassName="space-y-4"
      footer={
        <Link
          className="inline-flex min-h-10 w-full items-center justify-center rounded-md bg-[var(--vms-action)] px-4 text-sm font-semibold text-white hover:bg-[var(--vms-action-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vms-focus)]"
          href={`/admin/passages/${event.id}`}
        >
          View full details
          <ChevronRight className="ml-2 h-4 w-4" aria-hidden="true" />
        </Link>
      }
    >
      <div className="rounded-xl border border-[var(--vms-line)] bg-white p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="movement-avatar h-12 w-12 text-sm">
            {initials(event.person_name)}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-lg font-semibold tracking-tight">
              {event.person_name || "Unknown credential"}
            </h3>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              {readable(event.subject_type)} <span aria-hidden>·</span>{" "}
              {event.place_name || "Unknown Place"}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant={outcomeVariant(event)}>
                {event.outcome === "allowed"
                  ? "Access granted"
                  : "Access denied"}
              </Badge>
              <Badge variant={movementTone(event)}>
                {readable(stateLabel(event))}
              </Badge>
            </div>
          </div>
        </div>
        <p className="mt-4 flex items-center gap-2 border-t border-[var(--vms-line)] pt-3 text-sm font-medium">
          <Clock3 aria-hidden className="size-4 text-[var(--vms-ink-muted)]" />
          <time dateTime={event.occurred_at}>
            {formatDateTime(event.occurred_at, timeZone)}
          </time>
        </p>
      </div>

      {event.outcome !== "allowed" ? (
        <section className="rounded-xl border border-[var(--vms-danger)]/20 bg-[var(--vms-danger-subtle)] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--vms-danger)]">
            Reason access was denied
          </p>
          <p className="mt-1.5 text-sm font-medium text-[var(--vms-ink)]">
            {readable(event.reason_code)}
          </p>
        </section>
      ) : null}

      <section className="rounded-xl border border-[var(--vms-line)] bg-white p-4">
        <h3 className="text-sm font-semibold">Movement record</h3>
        <dl className="mt-3 space-y-3 text-sm">
          <DetailRow label="Direction" value={movementLabel(event)} />
          <DetailRow
            label="Checkpoint"
            value={event.gate_name || "Unknown checkpoint"}
          />
          <DetailRow
            label="Credential type"
            value={readable(event.credential_type)}
          />
          <DetailRow
            label="Credential reference"
            value={event.credential_reference || "Redacted"}
          />
        </dl>
      </section>

      {journey.length > 1 ? (
        <section className="rounded-xl border border-[var(--vms-line)] bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">
              Related checkpoint activity
            </h3>
            <span className="text-xs text-[var(--vms-ink-muted)]">
              {journey.length} events · {duration}
            </span>
          </div>
          <ol className="mt-3 space-y-3">
            {journey.map((item) => (
              <li key={item.id} className="flex items-center gap-3 text-sm">
                <span
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full",
                    item.outcome === "allowed"
                      ? "bg-[var(--vms-success)]"
                      : "bg-[var(--vms-danger)]",
                  )}
                />
                <span className="min-w-0 flex-1 truncate">
                  {item.gate_name || "Checkpoint"}
                </span>
                <time
                  className="text-xs text-[var(--vms-ink-muted)]"
                  dateTime={item.occurred_at}
                >
                  {formatTime(item.occurred_at, timeZone)}
                </time>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <p className="text-xs text-[var(--vms-ink-muted)]">
        Movement ID <span className="font-mono">{event.id}</span>
      </p>
    </Drawer>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[minmax(7rem,0.8fr)_minmax(0,1.2fr)] gap-3 border-b border-[var(--vms-line)] pb-2 last:border-0 last:pb-0">
      <dt className="text-[var(--vms-ink-muted)]">{label}</dt>
      <dd className="m-0 break-words text-right font-medium">{value}</dd>
    </div>
  );
}

export function PassagesDirectory() {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const { siteTimezone } = useSiteAccess();
  const queryConfig = useMemo(
    () => ({
      movement_page: { defaultValue: 1 },
      movement_page_size: { defaultValue: 20 },
      movement_search: { defaultValue: "" },
      movement_date: { defaultValue: "" },
      movement_filters: {
        defaultValue: {},
        serialize: (value: AccessEventFilters) =>
          Object.keys(value).length ? JSON.stringify(value) : undefined,
        deserialize: (value: string | null) => {
          if (!value) return {};
          try {
            const parsed = JSON.parse(value) as AccessEventFilters;
            const allowed = [
              "place_id",
              "gate_id",
              "party_id",
              "subject_site_employee_id",
              "subject_type",
              "credential_type",
              "direction",
              "outcome",
              "occurred_from",
              "occurred_to",
            ];
            return Object.fromEntries(
              Object.entries(parsed).filter(
                ([key, item]) =>
                  allowed.includes(key) && typeof item === "string",
              ),
            );
          } catch {
            return {};
          }
        },
      },
    }),
    [],
  );
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: queryConfig,
    skipInitialSync: true,
  });
  const [page, setPage] = useState(() => initializeFromUrl("movement_page"));
  const [pageSize, setPageSize] = useState(() =>
    initializeFromUrl("movement_page_size"),
  );
  const [searchInput, setSearchInput] = useState(
    () => initializeFromUrl("movement_search") || "",
  );
  const [search, setSearch] = useState(
    () => initializeFromUrl("movement_search") || "",
  );
  const [dateValue, setDateValue] = useState(
    () => initializeFromUrl("movement_date") || "",
  );
  const [filters, setFilters] = useState<AccessEventFilters>(
    () => initializeFromUrl("movement_filters") || {},
  );
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  useEffect(() => {
    syncToUrl({
      movement_page: page,
      movement_page_size: pageSize,
      movement_search: search,
      movement_date: dateValue,
      movement_filters: filters,
    });
  }, [dateValue, filters, page, pageSize, search, syncToUrl]);
  const dayStart = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return start.toISOString();
  }, []);

  const {
    gates,
    places,
    events: query,
    presence,
    entriesToday,
    exitsToday,
    deniedToday,
  } = useMovementQueries({
    siteId: selectedSite?.id,
    page,
    pageSize,
    search,
    filters,
    dayStart,
  });

  const events = useMemo(() => query.data?.items ?? [], [query.data?.items]);
  const journeys = useMemo(() => {
    const grouped = new Map<string, Passage[]>();
    for (const event of events) {
      const key = journeyKey(event);
      grouped.set(key, [...(grouped.get(key) ?? []), event]);
    }
    return new Map(
      Array.from(grouped.entries()).map(([key, items]) => [
        key,
        [...items].sort(
          (left, right) =>
            new Date(left.occurred_at).getTime() -
            new Date(right.occurred_at).getTime(),
        ),
      ]),
    );
  }, [events]);
  const selected = events.find((event) => event.id === selectedEventId) ?? null;
  const selectedJourney = selected
    ? journeys.get(journeyKey(selected)) || [selected]
    : [];
  const totalPages = query.data?.total_pages ?? 0;
  const activeFilterCount =
    [
      filters.subject_type,
      filters.credential_type,
      filters.gate_id,
      filters.direction,
      filters.outcome,
      filters.place_id,
    ].filter(Boolean).length +
    (filters.occurred_from ? 1 : 0) +
    (search ? 1 : 0);

  const appliedFilters = [
    ...(search ? [{ key: "search", label: `Search: ${search}` }] : []),
    ...(filters.subject_type
      ? [
          {
            key: "subject_type",
            label: `Person: ${readable(filters.subject_type)}`,
          },
        ]
      : []),
    ...(filters.credential_type
      ? [
          {
            key: "credential_type",
            label: `Credential: ${readable(filters.credential_type)}`,
          },
        ]
      : []),
    ...(filters.place_id
      ? [
          {
            key: "place_id",
            label: `Place: ${places.data?.find((place) => place.id === filters.place_id)?.name || "Selected place"}`,
          },
        ]
      : []),
    ...(filters.gate_id
      ? [
          {
            key: "gate_id",
            label: `Checkpoint: ${gates.data?.items.find((gate) => gate.id === filters.gate_id)?.name || "Selected checkpoint"}`,
          },
        ]
      : []),
    ...(filters.direction
      ? [
          {
            key: "direction",
            label: `Direction: ${filters.direction === "entry" ? "Check in" : "Check out"}`,
          },
        ]
      : []),
    ...(filters.outcome
      ? [
          {
            key: "outcome",
            label: `Result: ${filters.outcome === "allowed" ? "Granted" : "Denied"}`,
          },
        ]
      : []),
    ...(dateValue ? [{ key: "date", label: `Date: ${dateValue}` }] : []),
  ];

  function updateFilter(key: keyof AccessEventFilters, value: string) {
    setFilters((current) => ({ ...current, [key]: value || undefined }));
    setPage(1);
  }

  function updateDate(value: string) {
    setDateValue(value);
    setPage(1);
    if (!value) {
      setFilters((current) => ({
        ...current,
        occurred_from: undefined,
        occurred_to: undefined,
      }));
      return;
    }
    const start = new Date(`${value}T00:00:00`);
    const end = new Date(`${value}T23:59:59.999`);
    setFilters((current) => ({
      ...current,
      occurred_from: start.toISOString(),
      occurred_to: end.toISOString(),
    }));
  }

  const summaryQueries = [
    {
      label: "Entries today",
      isError: entriesToday.isError,
      isFetching: entriesToday.isFetching,
      refetch: entriesToday.refetch,
    },
    {
      label: "Exits today",
      isError: exitsToday.isError,
      isFetching: exitsToday.isFetching,
      refetch: exitsToday.refetch,
    },
    {
      label: "Currently on site",
      isError: presence.isError,
      isFetching: presence.isFetching,
      refetch: presence.refetch,
    },
    {
      label: "Denied attempts",
      isError: deniedToday.isError,
      isFetching: deniedToday.isFetching,
      refetch: deniedToday.refetch,
    },
  ];

  function clearFilters() {
    setFilters({});
    setSearch("");
    setSearchInput("");
    setDateValue("");
    setPage(1);
  }

  function removeAppliedFilter(key: string) {
    if (key === "search") {
      setSearch("");
      setSearchInput("");
    } else if (key === "date") {
      updateDate("");
    } else {
      updateFilter(key as keyof AccessEventFilters, "");
    }
  }

  function exportCsv() {
    const rows = [
      [
        "Time",
        "Person",
        "Type",
        "Credential",
        "Checkpoint",
        "Direction",
        "Access state",
        "Result",
        "Reason",
        "Operator",
      ],
      ...events.map((event) => [
        event.occurred_at,
        event.person_name || "",
        event.subject_type || "",
        event.credential_reference || "",
        event.gate_name || "",
        movementLabel(event),
        readable(stateLabel(event)),
        event.outcome,
        readable(event.reason_code),
        event.operator_name || "",
      ]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "movement-logs.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="movement-page">
      <PageHeader
        breadcrumbs={
          <nav
            aria-label="Breadcrumb"
            className="mb-2 flex items-center gap-2 text-xs text-[var(--vms-ink-muted)]"
          >
            <span>Access operations</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <strong className="text-[var(--vms-ink)]">Movement logs</strong>
          </nav>
        }
        title="Movement logs"
        description={`Audit entries, exits and checkpoint progress across ${selectedSite?.name || "this Site"}.`}
      />

      <MetricStrip
        label="Movement summary"
        metrics={[
          {
            icon: LogIn,
            label: "Entries today",
            value: entriesToday.data?.total ?? "—",
            detail:
              entriesToday.isError && entriesToday.data
                ? "Last loaded; refresh failed"
                : "Recorded at this Site",
            state:
              entriesToday.isError && !entriesToday.data
                ? "error"
                : entriesToday.isPending && !entriesToday.data
                  ? "loading"
                  : "ready",
          },
          {
            icon: LogOut,
            label: "Exits today",
            value: exitsToday.data?.total ?? "—",
            detail:
              exitsToday.isError && exitsToday.data
                ? "Last loaded; refresh failed"
                : "Recorded at this Site",
            state:
              exitsToday.isError && !exitsToday.data
                ? "error"
                : exitsToday.isPending && !exitsToday.data
                  ? "loading"
                  : "ready",
          },
          {
            icon: UsersRound,
            label: "Currently on site",
            value: presence.data?.total ?? "—",
            detail:
              presence.isError && presence.data
                ? "Last loaded; refresh failed"
                : "Based on recorded movements",
            state:
              presence.isError && !presence.data
                ? "error"
                : presence.isPending && !presence.data
                  ? "loading"
                  : "ready",
          },
          {
            icon: ShieldCheck,
            label: "Denied attempts",
            value: deniedToday.data?.total ?? "—",
            detail:
              deniedToday.isError && deniedToday.data
                ? "Last loaded; refresh failed"
                : "Recorded at this Site today",
            state:
              deniedToday.isError && !deniedToday.data
                ? "error"
                : deniedToday.isPending && !deniedToday.data
                  ? "loading"
                  : "ready",
          },
        ]}
      />

      {summaryQueries.some((query) => query.isError) ? (
        <InlineAlert
          tone="warning"
          title="Some movement summaries could not be refreshed"
          className="mb-4"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {summaryQueries
              .filter((summaryQuery) => summaryQuery.isError)
              .map((summaryQuery) => (
                <Button
                  key={summaryQuery.label}
                  size="sm"
                  variant="outline"
                  isLoading={summaryQuery.isFetching}
                  onClick={() => void summaryQuery.refetch()}
                >
                  Retry {summaryQuery.label}
                </Button>
              ))}
          </div>
        </InlineAlert>
      ) : null}

      <section className="movement-register">
        <div className="movement-toolbar">
          <form
            className="movement-search"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(searchInput.trim());
              setPage(1);
            }}
          >
            <Search aria-hidden="true" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-label="Search movement logs"
              placeholder="Search name, credential or checkpoint"
              maxLength={100}
            />
            {searchInput ? (
              <button
                type="button"
                className="movement-search-clear"
                aria-label="Clear movement search"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                  setPage(1);
                }}
              >
                <X aria-hidden="true" />
              </button>
            ) : null}
            <button type="submit">Search</button>
          </form>
          <Button variant="outline" onClick={exportCsv}>
            <Download aria-hidden="true" />
            Export
          </Button>
        </div>

        <div className="movement-filters" aria-label="Movement filters">
          <div className="movement-filter-heading">
            <div>
              <strong>Filter movements</strong>
              <span>
                {activeFilterCount
                  ? `${activeFilterCount} active`
                  : "Narrow by person, place, checkpoint or outcome"}
              </span>
            </div>
            {activeFilterCount ? (
              <button type="button" onClick={clearFilters}>
                Clear all
              </button>
            ) : null}
          </div>
          {appliedFilters.length ? (
            <div className="movement-filter-chips" aria-label="Applied filters">
              {appliedFilters.map(({ key, label }) => (
                <button
                  type="button"
                  className="movement-filter-chip"
                  key={key}
                  aria-label={`Remove ${label} filter`}
                  onClick={() => removeAppliedFilter(key)}
                >
                  {label}
                  <X aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : null}
          <FilterSelect
            label="Person type"
            value={filters.subject_type || ""}
            onChange={(value) => updateFilter("subject_type", value)}
            options={[
              { value: "", label: "All people" },
              { value: "visitor", label: "Visitors" },
              { value: "party", label: "Registered Parties" },
              { value: "site_employee", label: "Site employees" },
              { value: "unknown", label: "Unknown" },
            ]}
          />
          <FilterSelect
            label="Place"
            value={filters.place_id || ""}
            onChange={(value) => updateFilter("place_id", value)}
            options={[
              { value: "", label: "All places" },
              ...(places.data ?? []).map((place) => ({
                value: place.id,
                label: place.name,
              })),
            ]}
          />
          <FilterSelect
            label="Credential"
            value={filters.credential_type || ""}
            onChange={(value) => updateFilter("credential_type", value)}
            options={[
              { value: "", label: "All credentials" },
              { value: "invitation_qr", label: "Invitation QR" },
              { value: "badge_qr", label: "Badge QR" },
              { value: "permanent_code", label: "Permanent code" },
            ]}
          />
          <FilterSelect
            label="Checkpoint"
            value={filters.gate_id || ""}
            onChange={(value) => updateFilter("gate_id", value)}
            options={[
              { value: "", label: "All checkpoints" },
              ...(gates.data?.items ?? []).map((gate) => ({
                value: gate.id,
                label: gate.name,
              })),
            ]}
          />
          <FilterSelect
            label="Direction"
            value={filters.direction || ""}
            onChange={(value) => updateFilter("direction", value)}
            options={[
              { value: "", label: "All directions" },
              { value: "entry", label: "Check in" },
              { value: "exit", label: "Check out" },
            ]}
          />
          <FilterSelect
            label="Result"
            value={filters.outcome || ""}
            onChange={(value) => updateFilter("outcome", value)}
            options={[
              { value: "", label: "All results" },
              { value: "allowed", label: "Granted" },
              { value: "denied", label: "Denied" },
            ]}
          />
          <label className="movement-date">
            <span>Date range</span>
            <input
              type="date"
              value={dateValue}
              onChange={(event) => updateDate(event.target.value)}
              aria-label="Movement date"
            />
          </label>
        </div>

        {presence.data?.items.length ? (
          <section className="movement-presence" aria-label="Currently on site">
            <header>
              <strong>Currently on site</strong>
              <span>{presence.data.total} people</span>
            </header>
            <ul>
              {presence.data.items.map((item) => (
                <li
                  key={`${item.subject_type}:${item.party_id ?? item.site_employee_id ?? item.person_name}:${item.gate_id ?? "site"}`}
                >
                  <span className="movement-avatar">
                    {initials(item.person_name)}
                  </span>
                  <span>
                    <strong>{item.person_name}</strong>
                    <small>
                      {readable(item.subject_type)} ·{" "}
                      {item.gate_name || item.place_name || "Site"}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {gates.isError ? (
          <InlineAlert
            tone="warning"
            title="Checkpoint filter options could not be loaded"
            className="mb-3"
          >
            <Button
              size="sm"
              variant="outline"
              isLoading={gates.isFetching}
              onClick={() => void gates.refetch()}
            >
              Retry checkpoints
            </Button>
          </InlineAlert>
        ) : null}

        {query.isError && !query.data ? (
          <InlineAlert
            tone="danger"
            title="Movement logs could not be loaded"
            action={
              <Button
                size="sm"
                variant="outline"
                isLoading={query.isFetching}
                onClick={() => void query.refetch()}
              >
                Retry
              </Button>
            }
            className="mb-3"
          >
            {parseApiError(query.error).message}
          </InlineAlert>
        ) : null}

        {query.isError && query.data ? (
          <InlineAlert
            tone="warning"
            title="Showing previously loaded movements"
            action={
              <Button
                size="sm"
                variant="outline"
                isLoading={query.isFetching}
                onClick={() => void query.refetch()}
              >
                Retry
              </Button>
            }
            className="mb-3"
          >
            {parseApiError(query.error).message}
          </InlineAlert>
        ) : null}

        <div
          className="movement-table-scroll"
          role="region"
          aria-label="Movement events"
          tabIndex={0}
        >
          <table className="movement-table">
            <thead>
              <tr>
                <th aria-label="Expand movement" />
                <th>Person / Place</th>
                <th>Time</th>
                <th>Checkpoint</th>
                <th>Direction</th>
                <th>Result</th>
                <th aria-label="Movement details" />
              </tr>
            </thead>
            <tbody>
              {query.isPending ? (
                Array.from({ length: 6 }).map((_, index) => (
                  <tr key={index} className="movement-skeleton-row">
                    <td colSpan={7}>
                      <span />
                    </td>
                  </tr>
                ))
              ) : events.length ? (
                events.flatMap((event) => {
                  const journey = journeys.get(journeyKey(event)) || [event];
                  // Expand the clicked row only; never every scan that shares
                  // the same invitation or visitor group.
                  const expanded = expandedEventId === event.id;
                  return [
                    <tr key={event.id}>
                      <td>
                        <button
                          type="button"
                          className="movement-expand"
                          aria-label={`${expanded ? "Collapse" : "Expand"} movement progress for ${event.person_name || "credential"}`}
                          aria-expanded={expanded}
                          onClick={(click) => {
                            click.stopPropagation();
                            setExpandedEventId(expanded ? null : event.id);
                          }}
                        >
                          <ChevronDown
                            className={expanded ? "is-expanded" : undefined}
                            aria-hidden="true"
                          />
                        </button>
                      </td>
                      <td>
                        <span className="movement-person-cell">
                          <span className="movement-avatar">
                            {initials(event.person_name)}
                          </span>
                          <span>
                            <strong>
                              {event.person_name || "Unknown credential"}
                            </strong>
                            <small>{event.place_name || "Unknown Place"}</small>
                          </span>
                        </span>
                      </td>
                      <td>
                        <time dateTime={event.occurred_at}>
                          {formatDateTime(event.occurred_at, siteTimezone)}
                        </time>
                      </td>
                      <td>{event.gate_name || "Unknown checkpoint"}</td>
                      <td>
                        <span className="movement-direction-cell">
                          <span className="movement-direction">
                            {event.direction === "entry" ? (
                              <LogIn aria-hidden="true" />
                            ) : (
                              <LogOut aria-hidden="true" />
                            )}
                            {movementLabel(event)}
                          </span>
                          <small>{readable(stateLabel(event))}</small>
                        </span>
                      </td>
                      <td>
                        <Badge variant={outcomeVariant(event)}>
                          {event.outcome === "allowed" ? "Granted" : "Denied"}
                        </Badge>
                      </td>
                      <td>
                        <button
                          type="button"
                          aria-label={`View movement details for ${event.person_name || "credential"}`}
                          aria-haspopup="dialog"
                          className="movement-detail-trigger"
                          onClick={(click) => {
                            click.stopPropagation();
                            setSelectedEventId(event.id);
                          }}
                        >
                          <ArrowLeftRight aria-hidden="true" />
                        </button>
                      </td>
                    </tr>,
                    expanded ? (
                      <tr
                        key={`${event.id}:progress`}
                        className="movement-progress-row"
                      >
                        <td colSpan={7}>
                          <JourneyProgress
                            events={journey}
                            timeZone={siteTimezone}
                          />
                        </td>
                      </tr>
                    ) : null,
                  ].filter(Boolean);
                })
              ) : (
                <tr>
                  <td colSpan={7} className="movement-empty">
                    <ShieldCheck aria-hidden="true" />
                    <strong>No movements match these filters</strong>
                    <span>Adjust the search, checkpoint or date range.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="movement-pagination">
          <p aria-live="polite">
            Showing {events.length ? (page - 1) * pageSize + 1 : 0}–
            {Math.min(page * pageSize, query.data?.total ?? 0)} of{" "}
            {query.data?.total ?? 0} movements
          </p>
          <div>
            <label>
              Rows per page
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span>
              Page {page} of {Math.max(1, totalPages)}
            </span>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Next page"
              disabled={page >= totalPages}
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </footer>
      </section>

      {selected ? (
        <MovementDetails
          event={selected}
          journey={selectedJourney}
          timeZone={siteTimezone}
          onClose={() => setSelectedEventId(null)}
        />
      ) : null}
    </main>
  );
}
