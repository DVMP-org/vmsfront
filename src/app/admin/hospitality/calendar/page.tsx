"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BedDouble,
  CalendarCheck2,
  CircleSlash2,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import {
  Field,
  fieldControlClassName,
} from "@/components/ui/form/Field";
import {
  formatShortDate,
  formatWeekday,
  toZonedDateTimeInputValue,
  toDateInputValue,
} from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { hospitalityApi } from "@/features/hospitality/api";
import {
  HospitalityAdminPage,
  ModuleMetrics,
  ModulePanel,
  StatusPill,
} from "@/features/hospitality/HospitalityAdminPage";
import type { AvailabilityCell, Stay } from "@/features/hospitality/contracts";
import { StayReviewDrawer } from "@/features/hospitality/StayReviewDrawer";
import { useHospitalityAccess } from "@/features/hospitality/use-hospitality-access";

function dateInput(date: Date) {
  return toDateInputValue(date);
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function shiftCalendarDate(value: string, days: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function dateRangeErrors(from: string, to: string) {
  const fromError = !from
    ? "Choose a start date."
    : requestedDate(from) !== from
      ? "Choose a valid start date."
      : undefined;
  const toError = !to
    ? "Choose an end date."
    : requestedDate(to) !== to
      ? "Choose a valid end date."
      : undefined;
  if (fromError || toError) return { from: fromError, to: toError };
  const first = Date.parse(`${from}T00:00:00Z`);
  const last = Date.parse(`${to}T00:00:00Z`);
  if (last < first) {
    return { to: "Choose an end date on or after the start date." };
  }
  if (last - first > 44 * 86_400_000) {
    return { to: "Keep the range to 45 days or fewer." };
  }
  return {};
}

function requestedDate(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isFinite(parsed.getTime()) && dateInput(parsed) === value
    ? value
    : null;
}

function cellLabel(cell: AvailabilityCell) {
  if (cell.status === "occupied") return cell.guest_name || "In house";
  if (cell.status === "reserved") return cell.guest_name || "Reserved";
  if (cell.status === "blocked") return "Blocked";
  return "Open";
}

export default function HospitalityAvailabilityPage() {
  return (
    <Suspense fallback={<p role="status">Loading room availability…</p>}>
      <HospitalityAvailabilityContent />
    </Suspense>
  );
}

function HospitalityAvailabilityContent() {
  const access = useHospitalityAccess();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const requestedStayId = searchParams.get("stayId");
  const siteTimezone = access.siteTimezone;
  const requestedFrom = requestedDate(searchParams?.get("from") ?? null);
  const requestedTo = requestedDate(searchParams?.get("to") ?? null);
  const initialFrom =
    requestedFrom ||
    (requestedTo
      ? shiftCalendarDate(requestedTo, -13)
      : siteTimezone
        ? toZonedDateTimeInputValue(new Date(), siteTimezone).slice(0, 10)
        : "");
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(
    requestedTo || (initialFrom ? shiftCalendarDate(initialFrom, 13) : ""),
  );
  useEffect(() => {
    if (!siteTimezone || requestedFrom || requestedTo) return;
    const siteToday = toZonedDateTimeInputValue(new Date(), siteTimezone).slice(
      0,
      10,
    );
    setFrom(siteToday);
    setTo(shiftCalendarDate(siteToday, 13));
  }, [siteTimezone, requestedFrom, requestedTo]);
  const dateErrors = dateRangeErrors(from, to);
  const rangeValid = !dateErrors.from && !dateErrors.to;
  const [roomSearch, setRoomSearch] = useState(searchParams.get("room") ?? "");
  const [status, setStatus] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    if (rangeValid) {
      params.set("from", from);
      params.set("to", to);
    }
    if (roomSearch.trim()) params.set("room", roomSearch.trim());
    else params.delete("room");
    const query = params.toString();
    const nextUrl = query ? `${pathname}?${query}` : pathname;
    const currentQuery = searchParams.toString();
    const currentUrl = `${pathname}${currentQuery ? `?${currentQuery}` : ""}`;
    if (nextUrl !== currentUrl) router.replace(nextUrl, { scroll: false });
  }, [from, to, roomSearch, rangeValid, pathname, router, searchParams]);
  const availability = useQuery({
    queryKey: ["hospitality-availability", access.contextKey, from, to],
    queryFn: () => hospitalityApi.availability(from, to),
    enabled:
      !!siteTimezone &&
      !!access.organization?.id &&
      access.allowed("list") &&
      rangeValid,
    retry: false,
  });
  const requestedStay = useQuery({
    queryKey: ["hospitality", access.contextKey, "detail", requestedStayId],
    queryFn: () => hospitalityApi.get(requestedStayId!),
    enabled: Boolean(requestedStayId) && access.allowed("show"),
    retry: false,
  });
  const handleStayChanged = async (stay: Stay) => {
    queryClient.setQueryData(
      ["hospitality", access.contextKey, "detail", stay.id],
      stay,
    );
    await queryClient.invalidateQueries({
      queryKey: ["hospitality", access.contextKey],
    });
    await queryClient.invalidateQueries({
      queryKey: ["hospitality-availability", access.contextKey],
    });
  };
  const closeRequestedStay = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("stayId");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  };
  const rooms = useMemo(() => {
    const needle = roomSearch.trim().toLowerCase();
    return (availability.data ?? []).filter(({ room }) => {
      const matchesSearch =
        !needle ||
        room.name.toLowerCase().includes(needle) ||
        room.room_number.toLowerCase().includes(needle) ||
        room.room_type.toLowerCase().includes(needle);
      const matchesStatus = !status || room.status === status;
      return matchesSearch && matchesStatus;
    });
  }, [availability.data, roomSearch, status]);
  const dates = useMemo(() => {
    if (!rangeValid) return [];
    const values: string[] = [];
    let cursor = new Date(`${from}T12:00:00`);
    const end = new Date(`${to}T12:00:00`);
    while (cursor <= end && values.length < 45) {
      values.push(dateInput(cursor));
      cursor = addDays(cursor, 1);
    }
    return values;
  }, [from, rangeValid, to]);
  const totals = useMemo(() => {
    const cells = (availability.data ?? []).flatMap((row) => row.days);
    return {
      open: cells.filter((cell) => cell.status === "available").length,
      occupied: cells.filter((cell) => cell.status === "occupied").length,
      reserved: cells.filter((cell) => cell.status === "reserved").length,
      blocked: cells.filter((cell) => cell.status === "blocked").length,
    };
  }, [availability.data]);
  const summaryState = availability.isPending
    ? "loading"
    : availability.isError && !availability.data
      ? "error"
      : "ready";
  return (
    <HospitalityAdminPage
      access={access}
      title="Availability"
      description="Compare room inventory across arrival dates and open a guest folio without losing the operating context."
      secondaryActions={
        <Button
          variant="outline"
          onClick={() =>
            availability.refetch().then(() => {
              setStatus("");
              setRoomSearch("");
            })
          }
          isLoading={availability.isFetching}
        >
          Refresh
        </Button>
      }
    >
      <div className="space-y-5">
        <ModuleMetrics
          items={[
            {
              label: "Rooms in view",
              value: rooms.length,
              detail: `${availability.data?.length ?? 0} in inventory`,
              icon: BedDouble,
              state: summaryState,
            },
            {
              label: "Open room-nights",
              value: totals.open,
              detail: "Available to sell",
              icon: CalendarCheck2,
              state: summaryState,
            },
            {
              label: "Occupied",
              value: totals.occupied,
              detail: `${totals.reserved} reserved`,
              icon: UsersRound,
              state: summaryState,
            },
            {
              label: "Blocked",
              value: totals.blocked,
              detail: "Unavailable room-nights",
              icon: CircleSlash2,
              state: summaryState,
            },
          ]}
        />
        <ModulePanel
          title="Room calendar"
          description="A 45-day maximum keeps the operating view readable on mobile and desktop."
        >
          {!siteTimezone ? (
            <InlineAlert
              tone={access.profile.isError ? "danger" : "warning"}
              title={
                access.profile.isError
                  ? "Site time zone is unavailable"
                  : "Loading Site time zone"
              }
              action={
                access.profile.isError ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void access.profile.refetch()}
                  >
                    Retry
                  </Button>
                ) : undefined
              }
            >
              Availability dates use the Site calendar. The date range will be
              available when Site context loads.
            </InlineAlert>
          ) : null}
          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Field
              id="availability-from"
              label={`From${siteTimezone ? ` (${siteTimezone})` : ""}`}
              error={dateErrors.from}
            >
              {(control) => (
                <input
                  {...control}
                  type="date"
                  value={from}
                  disabled={!siteTimezone}
                  max={to}
                  onChange={(event) => setFrom(event.currentTarget.value)}
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <Field
              id="availability-to"
              label={`Through${siteTimezone ? ` (${siteTimezone})` : ""}`}
              error={dateErrors.to}
            >
              {(control) => (
                <input
                  {...control}
                  type="date"
                  value={to}
                  disabled={!siteTimezone}
                  min={from}
                  onChange={(event) => setTo(event.currentTarget.value)}
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <label className="space-y-1.5 text-sm font-medium">
              <span>Search rooms</span>
              <input
                type="search"
                value={roomSearch}
                placeholder="Number, name or type"
                onChange={(event) => setRoomSearch(event.currentTarget.value)}
                className={fieldControlClassName}
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium">
              <span>Room status</span>
              <select
                value={status}
                onChange={(event) => setStatus(event.currentTarget.value)}
                className={fieldControlClassName}
              >
                <option value="">All statuses</option>
                <option value="available">Available</option>
                <option value="reserved">Reserved</option>
                <option value="occupied">Occupied</option>
                <option value="cleaning">Cleaning</option>
                <option value="out_of_service">Out of service</option>
              </select>
            </label>
          </div>
          {!rangeValid ? null : availability.isError && !availability.data ? (
            <InlineAlert
              tone="danger"
              title="Availability could not be loaded"
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => availability.refetch()}
                >
                  Retry
                </Button>
              }
            >
              {parseApiError(availability.error).message}
            </InlineAlert>
          ) : (
            <>
              {availability.isError ? (
                <InlineAlert
                  tone="warning"
                  title="Showing the last loaded availability"
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void availability.refetch()}
                      isLoading={availability.isFetching}
                    >
                      Retry
                    </Button>
                  }
                >
                  {parseApiError(availability.error).message}
                </InlineAlert>
              ) : null}
              <div
                className="max-w-full overflow-auto rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]"
                tabIndex={0}
                role="region"
                aria-label="Room availability calendar"
              >
                <table className="w-max min-w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-[var(--vms-surface-subtle)]">
                      <th className="sticky left-0 z-10 min-w-48 border-b border-r border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-3 py-2 font-semibold">
                        Room
                      </th>
                      {dates.map((date) => (
                        <th
                          key={date}
                          className="min-w-28 border-b border-r border-[var(--vms-line)] px-2 py-2 text-center text-xs font-semibold"
                        >
                          <span className="block">
                            {formatWeekday(`${date}T12:00:00`)}
                          </span>
                          <span className="font-normal text-[var(--vms-ink-muted)]">
                            {formatShortDate(`${date}T12:00:00`)}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {availability.isPending ? (
                      <tr>
                        <td
                          colSpan={dates.length + 1}
                          className="px-4 py-10 text-center text-[var(--vms-ink-muted)]"
                        >
                          Loading availability…
                        </td>
                      </tr>
                    ) : rooms.length ? (
                      rooms.map(({ room, days }) => (
                        <tr key={room.id}>
                          <th className="sticky left-0 z-[1] border-b border-r border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 py-2 font-medium">
                            <span className="block">{room.name}</span>
                            <span className="text-xs font-normal text-[var(--vms-ink-muted)]">
                              {room.room_number} · {room.room_type}
                            </span>
                          </th>
                          {dates.map((date) => {
                            const cell = days.find((day) => day.date === date);
                            return (
                              <td
                                key={date}
                                className="border-b border-r border-[var(--vms-line)] p-1"
                              >
                                <AvailabilityCellView
                                  cell={cell}
                                  roomStatus={room.status}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={dates.length + 1}
                          className="px-4 py-8 text-center"
                        >
                          {!availability.data?.length ? (
                            <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                              <p className="text-sm font-medium text-[var(--vms-ink)]">
                                No room inventory is configured
                              </p>
                              <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
                                Add rooms before using this calendar to compare
                                availability.
                              </p>
                              <Button asChild size="sm" variant="outline">
                                <Link href="/admin/hospitality/rooms">
                                  Open room inventory
                                </Link>
                              </Button>
                            </div>
                          ) : (
                            <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                              <p className="text-sm font-medium text-[var(--vms-ink)]">
                                No rooms match these filters
                              </p>
                              <p className="text-xs text-[var(--vms-ink-muted)]">
                                Clear the room search and status to see all
                                inventory.
                              </p>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setRoomSearch("");
                                  setStatus("");
                                }}
                              >
                                Clear room filters
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-[var(--vms-ink-muted)]">
            <Legend tone="success" label="Open" />
            <Legend tone="warning" label="Reserved" />
            <Legend tone="info" label="Occupied" />
            <Legend tone="danger" label="Blocked" />
          </div>
        </ModulePanel>
      </div>
      <StayReviewDrawer
        contextKey={access.contextKey}
        siteTimezone={access.siteTimezone}
        isOpen={Boolean(requestedStayId)}
        onClose={closeRequestedStay}
        stay={requestedStay.data}
        isLoading={requestedStay.isPending && access.allowed("show")}
        error={
          requestedStay.isError
            ? parseApiError(requestedStay.error).message
            : requestedStayId && !access.allowed("show")
              ? "Hospitality stay view permission is required."
              : null
        }
        onRetry={() => void requestedStay.refetch()}
        canCheckIn={access.allowed("checkin")}
        canCheckOut={access.allowed("checkout")}
        canUpdate={access.allowed("update")}
        onChanged={async (stay) => handleStayChanged(stay)}
      />
    </HospitalityAdminPage>
  );
}

function AvailabilityCellView({
  cell,
  roomStatus,
}: {
  cell?: AvailabilityCell;
  roomStatus: string;
}) {
  if (!cell) {
    return (
      <span className="grid min-h-14 place-items-center rounded bg-[var(--vms-surface-subtle)] text-xs text-[var(--vms-ink-muted)]">
        Not reported
      </span>
    );
  }
  const tone =
    cell.status === "available"
      ? "success"
      : cell.status === "reserved"
        ? "warning"
        : cell.status === "occupied"
          ? "info"
          : "danger";
  const blockedReason =
    cell.status === "blocked"
      ? roomStatus === "cleaning"
        ? "Room is marked for cleaning"
        : roomStatus === "out_of_service"
          ? "Room is out of service"
          : "Room is unavailable"
      : null;
  return (
    <div
      className="min-h-14 min-w-24 rounded bg-[var(--vms-surface-subtle)] px-2 py-1.5"
      title={
        blockedReason ??
        `${humanize(cell.status)}${cell.guest_name ? `: ${cell.guest_name}` : ""}`
      }
      aria-label={blockedReason ?? undefined}
    >
      <StatusPill tone={tone}>{cellLabel(cell)}</StatusPill>
      {blockedReason ? (
        <span className="mt-1 block max-w-32 text-[10px] leading-4 text-[var(--vms-ink-muted)]">
          {blockedReason}
        </span>
      ) : null}
      {cell.stay_id ? (
        <Link
          href={`/admin/hospitality/billing/${cell.stay_id}`}
          className="mt-1 block truncate text-[11px] font-semibold text-[var(--vms-ink)] underline decoration-[var(--vms-line-strong)] underline-offset-2"
        >
          Open folio
        </Link>
      ) : null}
    </div>
  );
}

function Legend({
  tone,
  label,
}: {
  tone: "success" | "warning" | "info" | "danger";
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={
          tone === "success"
            ? "h-2 w-2 rounded-full bg-[var(--vms-success)]"
            : tone === "warning"
              ? "h-2 w-2 rounded-full bg-[var(--vms-warning)]"
              : tone === "info"
                ? "h-2 w-2 rounded-full bg-[var(--vms-info)]"
                : "h-2 w-2 rounded-full bg-[var(--vms-danger)]"
        }
      />
      {label}
    </span>
  );
}
