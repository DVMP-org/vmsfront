"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { formatDateTime } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import {
  maintenanceApi,
  type MaintenanceRequest,
} from "@/features/maintenance/api";
import type { HospitalityRoom } from "../contracts";

const OPEN_STATUSES: MaintenanceRequest["status"][] = [
  "open",
  "assigned",
  "in_progress",
  "pending_approval",
];

const statusTone: Record<
  MaintenanceRequest["status"],
  "neutral" | "info" | "success" | "warning"
> = {
  open: "warning",
  triaged: "info",
  assigned: "info",
  pending_approval: "warning",
  in_progress: "info",
  resolved: "success",
  closed: "neutral",
};

const priorityTone: Record<
  MaintenanceRequest["priority"],
  "neutral" | "info" | "warning" | "danger"
> = {
  low: "neutral",
  normal: "info",
  high: "warning",
  urgent: "danger",
};

export function RoomIssuesDialog({
  room,
  siteId,
  siteTimezone,
  onClose,
}: {
  room: HospitalityRoom | null;
  siteId: string;
  siteTimezone: string | null;
  onClose: () => void;
}) {
  const query = useQuery({
    queryKey: ["hospitality-room-issues", siteId, room?.id],
    queryFn: async () => {
      const pages = await Promise.all(
        OPEN_STATUSES.map((status) =>
          maintenanceApi.list({
            page: 1,
            page_size: 100,
            domain: "hospitality",
            place_id: room!.id,
            status,
          }),
        ),
      );
      return pages
        .flatMap((page) => page.items)
        .sort((first, second) =>
          second.updated_at.localeCompare(first.updated_at),
        );
    },
    enabled: Boolean(room && siteId),
  });

  return (
    <Modal
      isOpen={Boolean(room)}
      onClose={onClose}
      title={room ? `Open issues · ${room.name}` : "Open room issues"}
      description="Active maintenance requests linked to this room."
      size="md"
    >
      {query.isPending ? (
        <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
          Loading room issues…
        </p>
      ) : query.isError ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-[var(--vms-danger)]">
            {parseApiError(query.error).message}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : query.data?.length ? (
        <ul className="space-y-3">
          {query.data.map((request) => (
            <li
              key={request.id}
              className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold text-[var(--vms-ink)]">
                    {request.title}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                    {humanize(request.category)} · Updated{" "}
                    {formatDateTime(request.updated_at, siteTimezone)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={statusTone[request.status]}>
                    {humanize(request.status)}
                  </Badge>
                  <Badge variant={priorityTone[request.priority]}>
                    {humanize(request.priority)} priority
                  </Badge>
                </div>
              </div>
              {request.description ? (
                <p className="mt-3 whitespace-pre-wrap text-sm text-[var(--vms-ink-muted)]">
                  {request.description}
                </p>
              ) : null}
              <div className="mt-4">
                <Link
                  href={`/admin/hospitality/maintenance?issue=${encodeURIComponent(request.id)}`}
                  onClick={onClose}
                  className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-[var(--vms-action)] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                >
                  Open issue
                </Link>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-[var(--vms-line)] px-4 py-6 text-center text-sm text-[var(--vms-ink-muted)]">
          No open maintenance requests are currently linked to this room.
        </p>
      )}
    </Modal>
  );
}
