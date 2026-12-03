"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, Clock3, ConciergeBell, MessageSquareText } from "lucide-react";

import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type Column,
  type FilterDefinition,
} from "@/components/ui/DataTable";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { HospitalityAdminPage } from "@/features/hospitality/HospitalityAdminPage";
import { GuestServiceRequestDrawer } from "@/features/hospitality/components/GuestServiceRequestDrawer";
import type { GuestServiceRequest } from "@/features/hospitality/contracts";
import {
  useActOnHospitalityServiceRequest,
  useHospitalityServiceRequests,
} from "@/features/hospitality/queries";
import { useHospitalityAccess } from "@/features/hospitality/use-hospitality-access";
import { formatDateTime } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { formatMoneyWithCode } from "@/lib/currency";
import { humanize } from "@/lib/strings";

const requestStatuses = [
  "requested",
  "quoted",
  "accepted",
  "fulfilled",
  "declined",
  "cancelled",
] as const;

const statusTones: Record<GuestServiceRequest["status"], StatusTone> = {
  requested: "warning",
  quoted: "info",
  accepted: "success",
  fulfilled: "success",
  declined: "neutral",
  cancelled: "neutral",
};

const filters: FilterDefinition[] = [
  {
    field: "status",
    label: "Request status",
    type: "select",
    options: requestStatuses.map((status) => ({
      value: status,
      label: humanize(status),
    })),
  },
];

export default function HospitalityServiceRequestsPage() {
  const access = useHospitalityAccess();
  const router = useRouter();
  const pathname = usePathname();
  const requests = useHospitalityServiceRequests(
    access.contextKey,
    !!access.organization?.id && access.allowed("list"),
  );
  const update = useActOnHospitalityServiceRequest(access.contextKey);
  const [focusedRequestId, setFocusedRequestId] = useState<string | null>(null);

  useEffect(() => {
    const syncFocusedRequest = () => {
      setFocusedRequestId(
        new URLSearchParams(window.location.search).get("request"),
      );
    };
    syncFocusedRequest();
    window.addEventListener("popstate", syncFocusedRequest);
    return () => window.removeEventListener("popstate", syncFocusedRequest);
  }, []);

  const rows = useMemo(() => requests.data ?? [], [requests.data]);
  const counts = useMemo(() => {
    const count = (status: GuestServiceRequest["status"]) =>
      rows.filter((request) => request.status === status).length;
    return {
      requested: count("requested"),
      quoted: count("quoted"),
      accepted: count("accepted"),
      fulfilled: count("fulfilled"),
      closed: count("declined") + count("cancelled"),
    };
  }, [rows]);

  const selectedRequest =
    rows.find((request) => request.id === focusedRequestId) ?? null;
  const openRequest = (requestId: string) => {
    setFocusedRequestId(requestId);
    const params = new URLSearchParams(window.location.search);
    params.set("request", requestId);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };
  const closeRequest = () => {
    setFocusedRequestId(null);
    const params = new URLSearchParams(window.location.search);
    params.delete("request");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  };

  const columns: Column<GuestServiceRequest>[] = [
    {
      key: "guest_name",
      header: "Guest",
      sortable: true,
      minWidth: 170,
      accessor: (request) => (
        <span className="font-semibold">
          {request.guest_name || "Guest profile"}
        </span>
      ),
    },
    {
      key: "place_name",
      header: "Room",
      sortable: true,
      minWidth: 130,
      accessor: (request) => request.place_name || "Hospitality room",
    },
    {
      key: "request_text",
      header: "Request",
      sortable: true,
      minWidth: 240,
      accessor: (request) => (
        <button
          type="button"
          onClick={() => openRequest(request.id)}
          className="max-w-[32rem] text-left font-medium text-[var(--vms-ink)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        >
          <span className="line-clamp-2">{request.request_text}</span>
        </button>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      minWidth: 130,
      accessor: (request) => (
        <StatusBadge tone={statusTones[request.status]}>
          {humanize(request.status)}
        </StatusBadge>
      ),
    },
    {
      key: "created_at",
      header: "Received",
      sortable: true,
      minWidth: 155,
      accessor: (request) =>
        formatDateTime(request.created_at, access.siteTimezone),
    },
    {
      key: "quoted_amount",
      header: "Quote",
      sortable: true,
      minWidth: 130,
      accessor: (request) =>
        request.quoted_amount
          ? formatMoneyWithCode(
              request.quoted_amount,
              request.currency || "NGN",
            )
          : "—",
    },
    {
      key: "review",
      header: "",
      minWidth: 86,
      mobileHide: true,
      accessor: (request) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => openRequest(request.id)}
        >
          Review
        </Button>
      ),
    },
  ];

  return (
    <HospitalityAdminPage
      access={access}
      title="Guest service requests"
      description="Review in-stay requests, send quotes and track approved services through fulfilment."
    >
      <div className="space-y-5">
        <MetricStrip
          label="Guest request pipeline"
          metrics={[
            {
              label: "Needs a quote",
              value: counts.requested,
              detail: "New requests to review",
              icon: ConciergeBell,
              attention: counts.requested > 0,
            },
            {
              label: "Waiting on guest",
              value: counts.quoted,
              detail: "Quotes sent for approval",
              icon: Clock3,
            },
            {
              label: "Ready to fulfil",
              value: counts.accepted,
              detail: "Guest approved",
              icon: Check,
            },
            {
              label: "Fulfilled",
              value: counts.fulfilled,
              detail: "Recorded on the stay folio",
              icon: Check,
            },
            {
              label: "Closed",
              value: counts.closed,
              detail: "Declined or cancelled",
              icon: MessageSquareText,
            },
          ]}
        />

        <DataTable
          data={rows}
          columns={columns}
          tableLabel="Guest service requests"
          searchPlaceholder="Search guest, room or request"
          availableFilters={filters}
          pageSize={20}
          pageSizeOptions={[10, 20, 50, 100]}
          urlStateKey="hospitality-service-requests"
          isLoading={requests.isPending}
          isStale={requests.isError && Boolean(requests.data)}
          errorMessage={
            requests.isError && !requests.data
              ? parseApiError(requests.error).message
              : null
          }
          onRetry={() => void requests.refetch()}
          emptyMessage="No guest service requests match this view."
          mobileSummary={(request) => (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {request.guest_name || "Guest profile"}
                  </p>
                  <p className="truncate text-xs text-[var(--vms-ink-muted)]">
                    {request.place_name || "Hospitality room"}
                  </p>
                </div>
                <StatusBadge tone={statusTones[request.status]}>
                  {humanize(request.status)}
                </StatusBadge>
              </div>
              <button
                type="button"
                onClick={() => openRequest(request.id)}
                className="line-clamp-2 min-h-11 text-left text-sm text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
              >
                {request.request_text}
              </button>
              <div className="flex items-center justify-between gap-3 text-xs text-[var(--vms-ink-muted)]">
                <span>
                  {formatDateTime(request.created_at, access.siteTimezone)}
                </span>
                {request.quoted_amount ? (
                  <span>
                    {formatMoneyWithCode(
                      request.quoted_amount,
                      request.currency || "NGN",
                    )}
                  </span>
                ) : null}
              </div>
            </div>
          )}
        />
      </div>

      <GuestServiceRequestDrawer
        request={selectedRequest}
        isOpen={Boolean(selectedRequest)}
        canUpdate={access.allowed("update")}
        busy={update.isPending}
        siteTimezone={access.siteTimezone}
        onClose={closeRequest}
        onAction={(body) => {
          if (!selectedRequest) return;
          update.mutate({ id: selectedRequest.id, body });
        }}
      />
    </HospitalityAdminPage>
  );
}
