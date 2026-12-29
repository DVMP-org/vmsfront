"use client";

import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  DoorOpen,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState } from "react";
import { formatDateTime } from "@/lib/datetime";
import { titleCase } from "@/lib/strings";
import { parseApiError } from "@/lib/error-utils";
import { guestName, type Stay } from "@/features/hospitality/contracts";
import { ReportPanel } from "@/features/dashboard/DashboardPrimitives";
import { GuestStayAttention } from "./GuestStayAttention";
import { GuestStayFolio } from "./GuestStayFolio";
import { GuestStayHousekeeping } from "./GuestStayHousekeeping";
import { GuestStayServiceRequests } from "./GuestStayServiceRequests";
import { useGuestStays } from "./queries";

const STAY_RANK: Record<string, number> = {
  checked_in: 0,
  reserved: 1,
};

export function GuestStayDashboard({
  placeId,
  siteTimezone,
}: {
  placeId?: string;
  siteTimezone?: string | null;
} = {}) {
  const stays = useGuestStays();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const departures = (stays.data?.items ?? [])
      .filter(
        (stay) => stay.status === "checked_in" || stay.status === "reserved",
      )
      .map((stay) => new Date(stay.planned_check_out).getTime())
      .filter((departure) => departure > now)
      .map((departure) =>
        departure - now > 24 * 60 * 60 * 1000
          ? departure - 24 * 60 * 60 * 1000
          : departure,
      );
    if (!departures.length) return;
    const nextChange = Math.min(...departures);
    const timeout = window.setTimeout(
      () => setNow(Date.now()),
      Math.max(1, nextChange - now + 50),
    );
    return () => window.clearTimeout(timeout);
  }, [now, stays.data?.items]);
  const items = [...(stays.data?.items || [])]
    .filter(
      (stay) =>
        (stay.status === "checked_in" || stay.status === "reserved") &&
        (!placeId ||
          stay.room_assignments.some(
            (assignment) => assignment.room.id === placeId,
          )),
    )
    .sort(
      (left, right) =>
        (STAY_RANK[left.status] ?? 3) - (STAY_RANK[right.status] ?? 3) ||
        new Date(right.planned_check_in).getTime() -
          new Date(left.planned_check_in).getTime(),
    );

  return (
    <>
      {!stays.isPending && !stays.isError ? (
        <div className="mb-4">
          <GuestStayAttention
            stays={items}
            now={now}
            siteTimezone={siteTimezone}
          />
        </div>
      ) : null}
      <ReportPanel
        eyebrow="Your stay"
        title="Stay details and arrival"
        titleId="guest-stays-title"
        description="Hotel staff manage reservations and rooms. This view only shows your guest stay."
        action={
          <button
            type="button"
            onClick={() => stays.refetch()}
            disabled={stays.isFetching}
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 py-2 text-xs font-semibold text-[var(--vms-ink)] hover:bg-[var(--vms-surface-subtle)] disabled:opacity-50"
          >
            <RefreshCw
              className={
                stays.isFetching
                  ? "h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                  : "h-3.5 w-3.5"
              }
            />
            Refresh
          </button>
        }
      >
        {stays.isPending ? (
          <div className="grid gap-3 p-5">
            {[0, 1].map((item) => (
              <div
                key={item}
                className="h-32 animate-pulse rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : stays.isError ? (
          <div
            role="alert"
            className="m-5 rounded-[var(--vms-radius-control)] border border-[color-mix(in_srgb,var(--vms-danger)_35%,white)] bg-[var(--vms-danger-subtle)] p-4 text-sm text-[var(--vms-danger)]"
          >
            <p className="font-semibold">Stay details unavailable</p>
            <p className="mt-1">{parseApiError(stays.error).message}</p>
            <button
              type="button"
              onClick={() => stays.refetch()}
              className="mt-3 font-semibold underline"
            >
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center">
            <CalendarClock className="mx-auto h-8 w-8 text-slate-400" />
            <h3 className="mt-3 text-sm font-semibold">No stay assigned</h3>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              Hotel reservations linked to your account will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--vms-line)]">
            {items.map((stay) => (
              <StayCard
                key={stay.id}
                stay={stay}
                siteTimezone={siteTimezone}
                placeId={placeId}
              />
            ))}
          </div>
        )}
      </ReportPanel>
    </>
  );
}

function StayCard({
  stay,
  siteTimezone,
  placeId,
}: {
  stay: Stay;
  siteTimezone?: string | null;
  placeId?: string;
}) {
  const room = currentRoom(stay);
  const accessExpired =
    stay.is_overstay ||
    (stay.status === "checked_in" &&
      new Date(stay.planned_check_out).getTime() <= Date.now());
  const phase = stay.is_overstay
    ? "Overstay · access expired"
    : stay.status === "reserved" &&
        new Date(stay.planned_check_out).getTime() <= Date.now()
      ? "Stay expired"
      : stay.status === "checked_in"
        ? "Currently checked in"
        : stay.status === "reserved"
          ? "Arrival scheduled"
          : titleCase(stay.status);
  return (
    <div className="flex flex-col gap-4 p-5">
      <article className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[color-mix(in_srgb,var(--vms-success)_35%,white)] bg-[var(--vms-success-subtle)] px-2.5 py-1 text-[11px] font-semibold capitalize text-[var(--vms-success)]">
              {phase}
            </span>
            <span className="text-xs text-[var(--vms-ink-muted)]">
              {guestName(stay)}
            </span>
          </div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <CalendarClock className="mt-0.5 h-4 w-4 text-slate-400" />
              <div>
                <dt className="text-xs text-[var(--vms-ink-muted)]">Arrival</dt>
                <dd className="mt-0.5 text-sm font-medium">
                  {formatDateTime(stay.planned_check_in, siteTimezone)}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock3 className="mt-0.5 h-4 w-4 text-slate-400" />
              <div>
                <dt className="text-xs text-[var(--vms-ink-muted)]">
                  Departure
                </dt>
                <dd className="mt-0.5 text-sm font-medium">
                  {formatDateTime(stay.planned_check_out, siteTimezone)}
                </dd>
              </div>
            </div>
          </dl>
        </div>
        <div className="min-w-44 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
            {room ? (
              <DoorOpen className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Assigned room
          </p>
          <p className="mt-2 text-sm font-semibold">
            {room?.room.name || "Not assigned yet"}
          </p>
          <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
            {stay.actual_check_in
              ? `Checked in ${formatDateTime(stay.actual_check_in, siteTimezone)}`
              : "Check in at the hotel reception"}
          </p>
        </div>
      </article>

      {stay.status === "checked_in" && !accessExpired && room ? (
        <GuestStayServiceRequests stayId={stay.id} placeId={placeId} />
      ) : null}

      {stay.status === "checked_in" && !accessExpired && room ? (
        <GuestStayHousekeeping stayId={stay.id} roomName={room.room.name} />
      ) : null}

      <GuestStayFolio stayId={stay.id} siteTimezone={siteTimezone} />
    </div>
  );
}

function currentRoom(stay: Stay) {
  const now = Date.now();
  return [...stay.room_assignments]
    .reverse()
    .find(
      (assignment) =>
        new Date(assignment.assigned_from).getTime() <= now &&
        (!assignment.assigned_to ||
          new Date(assignment.assigned_to).getTime() > now),
    );
}
