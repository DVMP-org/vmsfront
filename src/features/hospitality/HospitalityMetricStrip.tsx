import { BedDouble, CalendarClock, CircleAlert, DoorOpen } from "lucide-react";
import {
  MetricStrip,
  type MetricDefinition,
} from "@/features/dashboard/MetricStrip";
import type { HospitalityRoom } from "./contracts";
import { roomReadiness } from "./room-readiness";

export function HospitalityMetricStrip({
  rooms,
  reservedCount,
  checkedInCount,
  arrivalsToday,
  departuresToday,
  dailyFlowLoading,
  dailyFlowError,
  roomsLoading,
  roomsError,
  staysLoading,
  staysError,
  checkedInLoading,
  checkedInError,
}: {
  rooms: HospitalityRoom[];
  reservedCount: number;
  checkedInCount: number;
  arrivalsToday: number;
  departuresToday: number;
  dailyFlowLoading: boolean;
  dailyFlowError: boolean;
  roomsLoading: boolean;
  roomsError: boolean;
  staysLoading: boolean;
  staysError: boolean;
  checkedInLoading: boolean;
  checkedInError: boolean;
}) {
  const roomState = roomsLoading ? "loading" : roomsError ? "error" : "ready";
  const readiness = roomReadiness(rooms);
  const roomMetrics: MetricDefinition[] =
    roomState === "ready" && rooms.length === 0
      ? [
          {
            icon: BedDouble,
            label: "Room inventory",
            value: "Not set up",
            detail: "Add rooms to track availability and housekeeping",
            href: "/admin/hospitality/rooms",
          },
        ]
      : [
          {
            icon: BedDouble,
            label: "Ready rooms",
            value: readiness.ready,
            detail: "Available, clean and without open issues",
            hint: "Rooms that are available, clean or inspected, and have no open maintenance request.",
            href: "/admin/hospitality/rooms",
            tone: "success",
            progress:
              roomState === "ready" && rooms.length
                ? {
                    value: readiness.ready,
                    max: rooms.length,
                    label: `${readiness.ready} of ${rooms.length} rooms ready`,
                  }
                : undefined,
            state: roomState,
          },
          {
            icon: CircleAlert,
            label: "Rooms needing work",
            value: readiness.issues.length,
            detail: "Cleaning, maintenance or out of service",
            hint: "Rooms that are dirty or in progress, out of service, or have open maintenance.",
            href: "/admin/hospitality/rooms",
            tone: readiness.issues.length ? "danger" : "success",
            status:
              roomState === "ready" && readiness.issues.length
                ? {
                    label: `${readiness.issues.length} open`,
                    tone: "danger" as const,
                  }
                : undefined,
            state: roomState,
          },
        ];
  return (
    <MetricStrip
      label="Hospitality operating summary"
      mobileColumns={2}
      collapsibleAfter={4}
      moreLabel="More hospitality metrics"
      metrics={[
        {
          icon: CalendarClock,
          label: "Reserved stays",
          value: reservedCount,
          detail: "Awaiting arrival review at this Site",
          href: "#stays",
          tone: "info",
          state: staysLoading ? "loading" : staysError ? "error" : "ready",
        },
        {
          icon: BedDouble,
          label: "Checked in",
          value: checkedInCount,
          detail: "Active guest stays at this Site",
          href: "#stays",
          tone: "success",
          state: checkedInLoading
            ? "loading"
            : checkedInError
              ? "error"
              : "ready",
        },
        ...roomMetrics,
        {
          icon: CalendarClock,
          label: "Arrivals today",
          value: arrivalsToday,
          detail: "Reserved stays due to check in today",
          tone: "info",
          state: dailyFlowLoading
            ? "loading"
            : dailyFlowError
              ? "error"
              : "ready",
        },
        {
          icon: DoorOpen,
          label: "Departures today",
          value: departuresToday,
          detail: "Guests due to depart the hotel today",
          tone: "neutral",
          state: dailyFlowLoading
            ? "loading"
            : dailyFlowError
              ? "error"
              : "ready",
        },
      ]}
    />
  );
}
